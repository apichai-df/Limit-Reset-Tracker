import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { TelegramSettingsClient } from "@/components/telegram/telegram-settings-client";
import { PageSkeleton } from "@/components/ui/page-skeleton";

async function TelegramSettingsContent() {
  const session = await requireActiveUser();
  const admin = createSupabaseAdminClient();

  const { data: connection } = await admin
    .from("telegram_connections")
    .select("verified, enabled, telegram_username, connected_at")
    .eq("user_id", session.userId)
    .maybeSingle();

  const botUsername = (process.env.TELEGRAM_BOT_USERNAME ?? "").replace(
    /^@/,
    ""
  );

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="user"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">เชื่อมต่อ Telegram</h1>
          <p className="text-sm text-neutral-500">
            ผูกบัญชี Telegram ส่วนตัวของคุณเพื่อรับแจ้งเตือนล่วงหน้าและเมื่อครบกำหนดรีเซต
          </p>
        </div>
        <TelegramSettingsClient
          botUsername={botUsername}
          connection={connection ?? null}
        />
      </div>
    </AppShell>
  );
}

export default function TelegramSettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TelegramSettingsContent />
    </Suspense>
  );
}
