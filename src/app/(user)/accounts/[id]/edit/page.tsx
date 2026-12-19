import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { AccountForm } from "@/components/accounts/account-form";
import { PageSkeleton } from "@/components/ui/page-skeleton";

async function EditAccountContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireActiveUser();
  const admin = createSupabaseAdminClient();

  const { data: account } = await admin
    .from("tracked_accounts")
    .select(
      "id, user_id, email, label, notes, reset_duration_seconds, reset_at"
    )
    .eq("id", id)
    .eq("user_id", session.userId)
    .maybeSingle();

  if (!account) {
    notFound();
  }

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

  const totalSec = Number(account.reset_duration_seconds);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="user"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">แก้ไขบัญชี / กำหนดเวลาใหม่</h1>
          <p className="text-sm text-neutral-500">{account.email}</p>
        </div>
        <AccountForm
          mode="edit"
          accountId={account.id}
          initialData={{
            email: account.email,
            label: account.label ?? "",
            notes: account.notes ?? "",
            days,
            hours,
            minutes,
            notificationsEnabled: pref?.enabled ?? true,
            notifyAtReset: pref?.notify_at_reset ?? true,
            reminderOffsetsSeconds: (intervals ?? [])
              .filter((i) => i.enabled)
              .map((i) => Number(i.offset_seconds)),
          }}
        />
      </div>
    </AppShell>
  );
}

export default function EditAccountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditAccountContent params={params} />
    </Suspense>
  );
}
