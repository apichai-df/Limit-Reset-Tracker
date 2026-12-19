-- ============================================================================
-- Limit Reset Tracker - Row Level Security (RLS) Policies
-- Migration: 20261219000002_rls_policies.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Security-definer helper functions (avoid RLS recursion on profiles)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_user(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND role = 'admin'
      AND status = 'active'
  );
$$;

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_link_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_processed_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_intervals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. profiles (Read-only from client; all mutations go through server-side APIs)
-- ----------------------------------------------------------------------------
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT
  USING (auth.uid() = id AND status = 'active');

CREATE POLICY profiles_select_admin
  ON public.profiles FOR SELECT
  USING (public.is_active_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 2. tracked_accounts (Users manage own; Admins can monitor all)
-- ----------------------------------------------------------------------------
CREATE POLICY tracked_accounts_select_own
  ON public.tracked_accounts FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY tracked_accounts_select_admin
  ON public.tracked_accounts FOR SELECT
  USING (public.is_active_admin(auth.uid()));

CREATE POLICY tracked_accounts_insert_own
  ON public.tracked_accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY tracked_accounts_update_own
  ON public.tracked_accounts FOR UPDATE
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()))
  WITH CHECK (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY tracked_accounts_delete_own
  ON public.tracked_accounts FOR DELETE
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

-- ----------------------------------------------------------------------------
-- 3. telegram_connections (Read-only from client; mutations via server APIs)
-- ----------------------------------------------------------------------------
CREATE POLICY telegram_connections_select_own
  ON public.telegram_connections FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY telegram_connections_select_admin
  ON public.telegram_connections FOR SELECT
  USING (public.is_active_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 4 & 5. telegram_link_tokens & telegram_processed_updates (Server-only)
-- No client policies: inaccessible via anon/authenticated keys.
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 6. notification_preferences (Users manage own; Admins can read all)
-- ----------------------------------------------------------------------------
CREATE POLICY notification_preferences_select_own
  ON public.notification_preferences FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY notification_preferences_select_admin
  ON public.notification_preferences FOR SELECT
  USING (public.is_active_admin(auth.uid()));

CREATE POLICY notification_preferences_insert_own
  ON public.notification_preferences FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND public.is_active_user(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.tracked_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY notification_preferences_update_own
  ON public.notification_preferences FOR UPDATE
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()))
  WITH CHECK (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY notification_preferences_delete_own
  ON public.notification_preferences FOR DELETE
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

-- ----------------------------------------------------------------------------
-- 7. reminder_intervals (Users manage own via account ownership; Admins read)
-- ----------------------------------------------------------------------------
CREATE POLICY reminder_intervals_select_own
  ON public.reminder_intervals FOR SELECT
  USING (
    public.is_active_user(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.tracked_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY reminder_intervals_select_admin
  ON public.reminder_intervals FOR SELECT
  USING (public.is_active_admin(auth.uid()));

CREATE POLICY reminder_intervals_insert_own
  ON public.reminder_intervals FOR INSERT
  WITH CHECK (
    public.is_active_user(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.tracked_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY reminder_intervals_update_own
  ON public.reminder_intervals FOR UPDATE
  USING (
    public.is_active_user(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.tracked_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_active_user(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.tracked_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY reminder_intervals_delete_own
  ON public.reminder_intervals FOR DELETE
  USING (
    public.is_active_user(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.tracked_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 8. notification_jobs (Read-only for owner & admin; mutations server-only)
-- ----------------------------------------------------------------------------
CREATE POLICY notification_jobs_select_own
  ON public.notification_jobs FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY notification_jobs_select_admin
  ON public.notification_jobs FOR SELECT
  USING (public.is_active_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 9. notification_history (Immutable read-only for owner & admin)
-- ----------------------------------------------------------------------------
CREATE POLICY notification_history_select_own
  ON public.notification_history FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user(auth.uid()));

CREATE POLICY notification_history_select_admin
  ON public.notification_history FOR SELECT
  USING (public.is_active_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 10. admin_audit_logs (Admin read-only; writes server-only)
-- ----------------------------------------------------------------------------
CREATE POLICY admin_audit_logs_select_admin
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_active_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 11. system_settings (Active users can read defaults; writes server-only)
-- ----------------------------------------------------------------------------
CREATE POLICY system_settings_select_active_user
  ON public.system_settings FOR SELECT
  USING (public.is_active_user(auth.uid()));
