-- ============================================================================
-- Limit Reset Tracker - Atomic RPC Functions & Seed Data
-- Migration: 20261219000003_functions_and_seed.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Atomic job claiming with FOR UPDATE SKIP LOCKED and lease expiration
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_due_notification_jobs(
  p_batch_size INTEGER DEFAULT 20,
  p_lease_seconds INTEGER DEFAULT 120
)
RETURNS SETOF public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH due_jobs AS (
    SELECT j.id
    FROM public.notification_jobs j
    WHERE (
      (j.status = 'pending' AND j.scheduled_at <= now())
      OR (j.status = 'failed' AND j.next_attempt_at IS NOT NULL AND j.next_attempt_at <= now())
      OR (
        j.status = 'processing'
        AND j.processing_started_at IS NOT NULL
        AND j.processing_started_at <= now() - make_interval(secs => p_lease_seconds)
      )
    )
    ORDER BY j.scheduled_at ASC
    LIMIT LEAST(GREATEST(p_batch_size, 1), 100)
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.notification_jobs nj
  SET
    status = 'processing',
    processing_started_at = now(),
    attempt_count = nj.attempt_count + 1
  FROM due_jobs
  WHERE nj.id = due_jobs.id
  RETURNING nj.*;
END;
$$;

-- Restrict execution of claim_due_notification_jobs to service_role only
REVOKE ALL ON FUNCTION public.claim_due_notification_jobs(INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_due_notification_jobs(INTEGER, INTEGER) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_notification_jobs(INTEGER, INTEGER) TO service_role;

-- ----------------------------------------------------------------------------
-- Atomic timer restart: new reset_cycle_id, new reset_at, cancel old jobs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.restart_tracked_account_timer(
  p_account_id UUID,
  p_user_id UUID
)
RETURNS public.tracked_accounts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account public.tracked_accounts;
  v_new_cycle_id UUID := gen_random_uuid();
BEGIN
  SELECT * INTO v_account
  FROM public.tracked_accounts
  WHERE id = p_account_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tracked account not found or access denied';
  END IF;

  -- Cancel unsent jobs from previous cycle
  UPDATE public.notification_jobs
  SET status = 'cancelled'
  WHERE account_id = p_account_id
    AND reset_cycle_id = v_account.reset_cycle_id
    AND status IN ('pending', 'failed');

  -- Update account with new cycle and server-authoritative reset_at
  UPDATE public.tracked_accounts
  SET
    reset_cycle_id = v_new_cycle_id,
    reset_at = now() + make_interval(secs => v_account.reset_duration_seconds)
  WHERE id = p_account_id
  RETURNING * INTO v_account;

  RETURN v_account;
END;
$$;

REVOKE ALL ON FUNCTION public.restart_tracked_account_timer(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.restart_tracked_account_timer(UUID, UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.restart_tracked_account_timer(UUID, UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Seed default system settings
-- ----------------------------------------------------------------------------
INSERT INTO public.system_settings (setting_key, setting_value)
VALUES (
  'default_reminders',
  '{
    "offsets_seconds": [86400, 21600, 3600],
    "notify_at_reset": true
  }'::jsonb
)
ON CONFLICT (setting_key) DO NOTHING;
