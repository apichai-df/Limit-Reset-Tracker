import { NextRequest, NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAdminAuditLog } from "@/lib/admin/audit";

/**
 * Safely re-queue a failed notification job without creating duplicates.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data: job, error: findError } = await admin
    .from("notification_jobs")
    .select("id, status, user_id, account_id")
    .eq("id", id)
    .single();

  if (findError || !job) {
    return NextResponse.json({ error: "ไม่พบงานแจ้งเตือนนี้" }, { status: 404 });
  }

  if (job.status !== "failed") {
    return NextResponse.json(
      { error: "สามารถสั่งลองใหม่ได้เฉพาะงานที่มีสถานะ failed เท่านั้น" },
      { status: 400 }
    );
  }

  const { error: updateError } = await admin
    .from("notification_jobs")
    .update({
      status: "pending",
      next_attempt_at: null,
      processing_started_at: null,
      last_error: null,
    })
    .eq("id", id)
    .eq("status", "failed");

  if (updateError) {
    return NextResponse.json(
      { error: "ไม่สามารถสั่งลองส่งใหม่ได้" },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminUserId: auth.session.userId,
    action: "notification.retry",
    targetUserId: job.user_id,
    details: { job_id: job.id, account_id: job.account_id },
  });

  return NextResponse.json({ success: true });
}
