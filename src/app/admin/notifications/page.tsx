import { Suspense } from "react";
import { requireActiveAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { RetryJobButton } from "@/components/admin/retry-job-button";
import { formatBangkokDateTime } from "@/lib/utils/time";

async function AdminNotificationsContent() {
  const session = await requireActiveAdmin();
  const admin = createSupabaseAdminClient();

  const [
    { count: pendingCount },
    { count: processingCount },
    { count: sentCount },
    { count: failedCount },
    { data: jobs },
    { data: profiles },
  ] = await Promise.all([
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "processing"),
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "sent"),
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed"),
    admin
      .from("notification_jobs")
      .select(
        "id, user_id, notification_type, scheduled_at, status, attempt_count, last_error"
      )
      .order("scheduled_at", { ascending: false })
      .limit(100),
    admin.from("profiles").select("id, username"),
  ]);

  const userMap = new Map((profiles ?? []).map((p) => [p.id, p.username]));

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="admin"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">ติดตามการแจ้งเตือน</h1>
          <p className="text-sm text-neutral-500">
            ตรวจสอบสถานะคิวงาน Telegram ทั้งระบบและสั่งลองส่งใหม่สำหรับงานที่ผิดพลาด
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">รอดำเนินการ (Pending)</div>
            <div className="mt-1 text-2xl font-bold">{pendingCount ?? 0}</div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">กำลังส่ง (Processing)</div>
            <div className="mt-1 text-2xl font-bold text-amber-600">
              {processingCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">ส่งสำเร็จ (Sent)</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">
              {sentCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">ล้มเหลว (Failed)</div>
            <div className="mt-1 text-2xl font-bold text-red-600">
              {failedCount ?? 0}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950">
              <tr>
                <th className="px-4 py-3">ผู้ใช้</th>
                <th className="px-4 py-3">ประเภท</th>
                <th className="px-4 py-3">เวลาที่กำหนด</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3">ลองครั้งที่</th>
                <th className="px-4 py-3">ข้อผิดพลาด</th>
                <th className="px-4 py-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {(jobs ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-neutral-500"
                  >
                    ยังไม่มีคิวงานแจ้งเตือนในระบบ
                  </td>
                </tr>
              ) : (
                (jobs ?? []).map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-3 font-medium">
                      {userMap.get(job.user_id) ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {job.notification_type === "reset_complete"
                        ? "ครบกำหนดรีเซต"
                        : "แจ้งเตือนล่วงหน้า"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {formatBangkokDateTime(job.scheduled_at)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs dark:bg-neutral-800">
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">{job.attempt_count}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-red-500">
                      {job.last_error ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {job.status === "failed" ? (
                        <RetryJobButton jobId={job.id} />
                      ) : (
                        <span className="text-xs text-neutral-400">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

export default function AdminNotificationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminNotificationsContent />
    </Suspense>
  );
}
