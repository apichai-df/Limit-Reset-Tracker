import { Suspense } from "react";
import { requireActiveAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import {
  formatBangkokDateTime,
  formatDurationThai,
  getCurrentTimestampMs,
} from "@/lib/utils/time";

async function AdminAccountsContent() {
  const session = await requireActiveAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: accounts }, { data: profiles }] = await Promise.all([
    admin
      .from("tracked_accounts")
      .select(
        "id, user_id, email, label, reset_duration_seconds, reset_at, created_at"
      )
      .order("reset_at", { ascending: true })
      .limit(200),
    admin.from("profiles").select("id, username"),
  ]);

  const userMap = new Map((profiles ?? []).map((p) => [p.id, p.username]));
  const nowMs = getCurrentTimestampMs();

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="admin"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">บัญชีที่ติดตามทั้งหมด</h1>
          <p className="text-sm text-neutral-500">
            ตรวจสอบรายการบัญชีและกำหนดเวลารีเซตของผู้ใช้ทุกคนในระบบ
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950">
              <tr>
                <th className="px-4 py-3">เจ้าของ</th>
                <th className="px-4 py-3">อีเมล</th>
                <th className="px-4 py-3">ป้ายชื่อ</th>
                <th className="px-4 py-3">รอบเวลา</th>
                <th className="px-4 py-3">กำหนดรีเซต</th>
                <th className="px-4 py-3">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {(accounts ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-neutral-500"
                  >
                    ยังไม่มีบัญชีที่ติดตามในระบบ
                  </td>
                </tr>
              ) : (
                (accounts ?? []).map((acc) => {
                  const isComplete = Date.parse(acc.reset_at) <= nowMs;
                  return (
                    <tr key={acc.id}>
                      <td className="px-4 py-3 font-medium">
                        {userMap.get(acc.user_id) ?? "-"}
                      </td>
                      <td className="px-4 py-3">{acc.email}</td>
                      <td className="px-4 py-3 text-xs text-neutral-500">
                        {acc.label ?? "-"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {formatDurationThai(Number(acc.reset_duration_seconds))}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {formatBangkokDateTime(acc.reset_at)} น.
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${
                            isComplete
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                          }`}
                        >
                          {isComplete ? "ครบกำหนดแล้ว" : "กำลังรอ"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

export default function AdminAccountsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminAccountsContent />
    </Suspense>
  );
}
