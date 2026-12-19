import { Suspense } from "react";
import { requireActiveAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { DefaultRemindersForm } from "@/components/admin/default-reminders-form";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import type { DefaultRemindersSetting } from "@/types/database";

async function AdminSettingsContent() {
  const session = await requireActiveAdmin();
  const admin = createSupabaseAdminClient();

  const { data: setting } = await admin
    .from("system_settings")
    .select("setting_value")
    .eq("setting_key", "default_reminders")
    .maybeSingle();

  const defaults = (setting?.setting_value ?? {
    offsets_seconds: [86400, 21600, 3600],
    notify_at_reset: true,
  }) as DefaultRemindersSetting;

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="admin"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">ตั้งค่าระบบ</h1>
          <p className="text-sm text-neutral-500">
            จัดการค่าเริ่มต้นของระบบสำหรับบัญชีที่เพิ่มใหม่
          </p>
        </div>
        <DefaultRemindersForm
          initialOffsetsSeconds={defaults.offsets_seconds ?? []}
          initialNotifyAtReset={defaults.notify_at_reset ?? true}
        />
      </div>
    </AppShell>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
