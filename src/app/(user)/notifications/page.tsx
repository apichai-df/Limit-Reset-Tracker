import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { formatBangkokDateTime } from "@/lib/utils/time";

async function NotificationsContent() {
  const session = await requireActiveUser();
  const admin = createSupabaseAdminClient();

  const { data: history } = await admin
    .from("notification_history")
    .select(
      "id, account_email, notification_type, scheduled_at, status, error_message, sent_at"
    )
    .eq("user_id", session.userId)
    .order("sent_at", { ascending: false })
    .limit(100);

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="user"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">ประวัติการแจ้งเตือน</h1>
          <p className="text-sm text-neutral-500">
            รายการแจ้งเตือนล่าสุดที่ระบบส่งไปยัง Telegram ของคุณ
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950">
              <tr>
                <th className="px-4 py-3">บัญชีอีเมล</th>
                <th className="px-4 py-3">ประเภท</th>
                <th className="px-4 py-3">เวลาที่กำหนด</th>
                <th className="px-4 py-3">เวลาที่ส่งจริง</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3">หมายเหตุ/ข้อผิดพลาด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {(history ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-neutral-500"
                  >
                    ยังไม่มีประวัติการแจ้งเตือน
                  </td>
                </tr>
              ) : (
                (history ?? []).map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-medium">
                      {row.account_email}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {row.notification_type === "reset_complete"
                        ? "ครบกำหนดรีเซต"
                        : "แจ้งเตือนล่วงหน้า"}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500">
                      {formatBangkokDateTime(row.scheduled_at)}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500">
                      {formatBangkokDateTime(row.sent_at)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          row.status === "sent"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                        }`}
                      >
                        {row.status === "sent" ? "ส่งสำเร็จ" : "ล้มเหลว"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-red-500">
                      {row.error_message ?? "-"}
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

export default function NotificationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NotificationsContent />
    </Suspense>
  );
}
