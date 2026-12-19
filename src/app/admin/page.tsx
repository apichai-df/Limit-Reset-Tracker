import { Suspense } from "react";
import Link from "next/link";
import { requireActiveAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/ui/page-skeleton";

async function AdminDashboardContent() {
  const session = await requireActiveAdmin();
  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  const [
    { count: totalUsers },
    { count: activeUsers },
    { count: disabledUsers },
    { count: totalAccounts },
    { count: activeCountdowns },
    { count: completedResets },
    { count: connectedTelegram },
    { count: failedNotifications },
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "disabled"),
    admin.from("tracked_accounts").select("id", { count: "exact", head: true }),
    admin
      .from("tracked_accounts")
      .select("id", { count: "exact", head: true })
      .gt("reset_at", nowIso),
    admin
      .from("tracked_accounts")
      .select("id", { count: "exact", head: true })
      .lte("reset_at", nowIso),
    admin
      .from("telegram_connections")
      .select("id", { count: "exact", head: true })
      .eq("verified", true),
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed"),
  ]);

  const stats = [
    { label: "ผู้ใช้ทั้งหมด", value: totalUsers ?? 0, color: "" },
    {
      label: "ผู้ใช้ที่ใช้งานอยู่",
      value: activeUsers ?? 0,
      color: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "ผู้ใช้ที่ถูกปิดใช้งาน",
      value: disabledUsers ?? 0,
      color: "text-red-600 dark:text-red-400",
    },
    { label: "บัญชีที่ติดตามทั้งหมด", value: totalAccounts ?? 0, color: "" },
    {
      label: "กำลังนับถอยหลัง",
      value: activeCountdowns ?? 0,
      color: "text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "รีเซตครบกำหนดแล้ว",
      value: completedResets ?? 0,
      color: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "เชื่อมต่อ Telegram แล้ว",
      value: connectedTelegram ?? 0,
      color: "text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "แจ้งเตือนล้มเหลว",
      value: failedNotifications ?? 0,
      color: "text-red-600 dark:text-red-400",
    },
  ];

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="admin"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">ภาพรวมผู้ดูแลระบบ</h1>
          <p className="text-sm text-neutral-500">
            สรุปสถานะการใช้งาน ระบบติดตาม และคิวการแจ้งเตือนทั้งหมด
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="text-xs text-neutral-500">{item.label}</div>
              <div className={`mt-1 text-2xl font-bold ${item.color}`}>
                {item.value}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/admin/users"
            className="rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-indigo-400 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h2 className="font-semibold">จัดการผู้ใช้</h2>
            <p className="mt-1 text-xs text-neutral-500">
              สร้าง ปิดใช้งาน ลบ และรีเซตรหัสผ่านบัญชีผู้ใช้
            </p>
          </Link>
          <Link
            href="/admin/notifications"
            className="rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-indigo-400 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h2 className="font-semibold">ติดตามการแจ้งเตือน</h2>
            <p className="mt-1 text-xs text-neutral-500">
              ตรวจสอบคิวงานที่รอดำเนินการ ส่งสำเร็จ หรือผิดพลาด
            </p>
          </Link>
          <Link
            href="/admin/settings"
            className="rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-indigo-400 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h2 className="font-semibold">ตั้งค่าเริ่มต้นระบบ</h2>
            <p className="mt-1 text-xs text-neutral-500">
              กำหนดค่าเริ่มต้นรอบเวลาการแจ้งเตือนสำหรับบัญชีใหม่
            </p>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
