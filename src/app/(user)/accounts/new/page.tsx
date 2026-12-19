import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { AccountForm } from "@/components/accounts/account-form";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import type { DefaultRemindersSetting } from "@/types/database";

async function NewAccountContent() {
  const session = await requireActiveUser();
  const admin = createSupabaseAdminClient();

  const { data: setting } = await admin
    .from("system_settings")
    .select("setting_value")
    .eq("setting_key", "default_reminders")
    .maybeSingle();

  const defaults = setting?.setting_value as
    | DefaultRemindersSetting
    | undefined;

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="user"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">เพิ่มบัญชีที่ติดตาม</h1>
          <p className="text-sm text-neutral-500">
            กรอกอีเมลและกำหนดระยะเวลาหรือวันที่ต้องการติดตามการรีเซต
          </p>
        </div>
        <AccountForm
          mode="create"
          initialData={{
            email: "",
            label: "",
            notes: "",
            days: 7,
            hours: 0,
            minutes: 0,
            notificationsEnabled: true,
            notifyAtReset: defaults?.notify_at_reset ?? true,
            reminderOffsetsSeconds: defaults?.offsets_seconds ?? [
              86400, 21600, 3600,
            ],
          }}
        />
      </div>
    </AppShell>
  );
}

export default function NewAccountPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewAccountContent />
    </Suspense>
  );
}
