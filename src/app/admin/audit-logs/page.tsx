import { Suspense } from "react";
import { requireActiveAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { formatBangkokDateTime } from "@/lib/utils/time";

async function AuditLogsContent() {
  const session = await requireActiveAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: logs }, { data: profiles }] = await Promise.all([
    admin
      .from("admin_audit_logs")
      .select("id, admin_user_id, action, target_user_id, details, created_at")
      .order("created_at", { ascending: false })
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
          <h1 className="text-2xl font-bold">บันทึกการทำงานผู้ดูแลระบบ (Audit Logs)</h1>
          <p className="text-sm text-neutral-500">
            ตรวจสอบประวัติการดำเนินการสำคัญของผู้ดูแลระบบย้อนหลัง
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950">
              <tr>
                <th className="px-4 py-3">เวลา</th>
                <th className="px-4 py-3">ผู้ดำเนินการ</th>
                <th className="px-4 py-3">การกระทำ</th>
                <th className="px-4 py-3">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {(logs ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-neutral-500"
                  >
                    ยังไม่มีบันทึกการใช้งาน
                  </td>
                </tr>
              ) : (
                (logs ?? []).map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 text-xs text-neutral-500">
                      {formatBangkokDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {log.admin_user_id
                        ? (userMap.get(log.admin_user_id) ?? "-")
                        : "-"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                    <td className="max-w-md truncate px-4 py-3 font-mono text-xs text-neutral-500">
                      {JSON.stringify(log.details)}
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

export default function AdminAuditLogsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuditLogsContent />
    </Suspense>
  );
}
