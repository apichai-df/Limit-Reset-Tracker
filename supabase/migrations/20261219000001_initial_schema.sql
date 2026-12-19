-- ============================================================================
-- Limit Reset Tracker - Initial Database Schema
-- Migration: 20261219000001_initial_schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared trigger function to automatically update updated_at timestamps
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (Linked 1:1 to auth.users; never stores passwords)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  must_change_password BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-z0-9_.-]{3,32}$')
);

CREATE INDEX idx_profiles_role_status ON public.profiles(role, status);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. tracked_accounts (Stores authoritative UTC reset_at deadlines)
-- ----------------------------------------------------------------------------
CREATE TABLE public.tracked_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  label TEXT,
  notes TEXT,
  reset_duration_seconds BIGINT NOT NULL CHECK (reset_duration_seconds > 0 AND reset_duration_seconds <= 31536000),
  reset_at TIMESTAMPTZ NOT NULL,
  reset_cycle_id UUID NOT NULL DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tracked_accounts_user_reset ON public.tracked_accounts(user_id, reset_at ASC);
CREATE INDEX idx_tracked_accounts_reset_at ON public.tracked_accounts(reset_at ASC);

CREATE TRIGGER trg_tracked_accounts_updated_at
  BEFORE UPDATE ON public.tracked_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. telegram_connections (One verified Telegram chat per user)
-- ----------------------------------------------------------------------------
CREATE TABLE public.telegram_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  telegram_chat_id TEXT UNIQUE,
  telegram_user_id TEXT,
  telegram_username TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true,
  connected_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_telegram_connections_verified_enabled
  ON public.telegram_connections(verified, enabled)
  WHERE verified = true AND enabled = true;

CREATE TRIGGER trg_telegram_connections_updated_at
  BEFORE UPDATE ON public.telegram_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. telegram_link_tokens (Hashed one-time tokens expiring in 10 minutes)
-- ----------------------------------------------------------------------------
CREATE TABLE public.telegram_link_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_telegram_link_tokens_user_expires
  ON public.telegram_link_tokens(user_id, expires_at DESC);

-- ----------------------------------------------------------------------------
-- 5. telegram_processed_updates (Webhook update_id deduplication)
-- ----------------------------------------------------------------------------
CREATE TABLE public.telegram_processed_updates (
  update_id BIGINT PRIMARY KEY,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. notification_preferences (Per tracked account settings)
-- ----------------------------------------------------------------------------
CREATE TABLE public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id UUID NOT NULL UNIQUE REFERENCES public.tracked_accounts(id) ON DELETE CASCADE,
  notify_at_reset BOOLEAN NOT NULL DEFAULT true,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notification_preferences_user_id ON public.notification_preferences(user_id);

CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. reminder_intervals (Custom & preset reminder offsets in seconds)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reminder_intervals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.tracked_accounts(id) ON DELETE CASCADE,
  offset_seconds BIGINT NOT NULL CHECK (offset_seconds > 0 AND offset_seconds <= 31536000),
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_reminder_intervals_account_offset UNIQUE (account_id, offset_seconds)
);

CREATE INDEX idx_reminder_intervals_account_enabled
  ON public.reminder_intervals(account_id, enabled);

-- ----------------------------------------------------------------------------
-- 8. notification_jobs (Background queue with cycle-based deduplication)
-- ----------------------------------------------------------------------------
CREATE TABLE public.notification_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.tracked_accounts(id) ON DELETE CASCADE,
  reset_cycle_id UUID NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('reminder', 'reset_complete')),
  offset_seconds BIGINT NOT NULL DEFAULT 0 CHECK (offset_seconds >= 0),
  scheduled_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ,
  processing_started_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_notification_jobs_cycle_event
    UNIQUE (account_id, reset_cycle_id, notification_type, offset_seconds)
);

CREATE INDEX idx_notification_jobs_due_pending
  ON public.notification_jobs(scheduled_at ASC)
  WHERE status = 'pending';

CREATE INDEX idx_notification_jobs_due_retry
  ON public.notification_jobs(next_attempt_at ASC)
  WHERE status = 'failed' AND next_attempt_at IS NOT NULL;

CREATE INDEX idx_notification_jobs_user_status
  ON public.notification_jobs(user_id, status, scheduled_at DESC);

CREATE INDEX idx_notification_jobs_cycle
  ON public.notification_jobs(account_id, reset_cycle_id, status);

-- ----------------------------------------------------------------------------
-- 9. notification_history (Immutable delivery log preserved across cycles)
-- ----------------------------------------------------------------------------
CREATE TABLE public.notification_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.tracked_accounts(id) ON DELETE SET NULL,
  account_email TEXT NOT NULL,
  reset_cycle_id UUID NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('reminder', 'reset_complete')),
  scheduled_at TIMESTAMPTZ,
  message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  error_message TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notification_history_user_created
  ON public.notification_history(user_id, created_at DESC);

CREATE INDEX idx_notification_history_status_created
  ON public.notification_history(status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. admin_audit_logs (Server-written administrative action trail)
-- ----------------------------------------------------------------------------
CREATE TABLE public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_admin_audit_logs_created ON public.admin_audit_logs(created_at DESC);
CREATE INDEX idx_admin_audit_logs_admin ON public.admin_audit_logs(admin_user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 11. system_settings (Global configuration & default reminder intervals)
-- ----------------------------------------------------------------------------
CREATE TABLE public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT NOT NULL UNIQUE,
  setting_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
