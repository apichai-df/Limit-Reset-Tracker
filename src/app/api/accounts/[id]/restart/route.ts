import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { buildNotificationJobsForCycle } from "@/lib/notifications/scheduler";
import type { TrackedAccountRow } from "@/types/database";

/**
 * Restart countdown using server-authoritative time + original duration.
 * Cancels old-cycle pending jobs and schedules new-cycle jobs while preserving history.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data: restarted, error: rpcError } = await admin.rpc(
    "restart_tracked_account_timer",
    {
      p_account_id: id,
      p_user_id: auth.session.userId,
    }
  );

  if (rpcError || !restarted) {
    return NextResponse.json(
      { error: "ไม่สามารถเริ่มนับถอยหลังใหม่ได้ หรือไม่พบบัญชีนี้" },
      { status: 404 }
    );
  }

  const account = restarted as TrackedAccountRow;

  const [{ data: pref }, { data: intervals }] = await Promise.all([
    admin
      .from("notification_preferences")
      .select("notify_at_reset, enabled")
      .eq("account_id", id)
      .maybeSingle(),
    admin
      .from("reminder_intervals")
      .select("offset_seconds, enabled")
      .eq("account_id", id),
  ]);

  const offsets = (intervals ?? [])
    .filter((i) => i.enabled)
    .map((i) => Number(i.offset_seconds));

  const { jobs, skippedPastCount } = buildNotificationJobsForCycle({
    userId: auth.session.userId,
    accountId: account.id,
    resetCycleId: account.reset_cycle_id,
    resetAtIso: account.reset_at,
    reminderOffsetsSeconds: offsets,
    notifyAtReset: pref?.notify_at_reset ?? true,
    enabled: pref?.enabled ?? true,
  });

  if (jobs.length > 0) {
    await admin.from("notification_jobs").insert(jobs);
  }

  return NextResponse.json({
    account,
    scheduledJobsCount: jobs.length,
    skippedPastCount,
    serverTimeMs: Date.now(),
  });
}
