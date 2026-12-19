import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { AccountsBoard } from "@/components/accounts/accounts-board";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { getCurrentTimestampMs } from "@/lib/utils/time";
import type { TrackedAccountRow } from "@/types/database";

async function DashboardContent() {
  const session = await requireActiveUser();
  const admin = createSupabaseAdminClient();
  const nowMs = getCurrentTimestampMs();
  const nowIso = new Date(nowMs).toISOString();
  const soonIso = new Date(nowMs + 24 * 60 * 60 * 1000).toISOString();

  const [
    { data: accounts, count: totalCount },
    { count: activeCount },
    { count: soonCount },
    { count: completedCount },
    { data: tgConn },
  ] = await Promise.all([
    admin
      .from("tracked_accounts")
      .select(
        "id, user_id, email, label, notes, reset_duration_seconds, reset_at, reset_cycle_id, created_at, updated_at",
        { count: "exact" }
      )
      .eq("user_id", session.userId)
      .order("reset_at", { ascending: true })
      .range(0, 11),
    admin
      .from("tracked_accounts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", session.userId)
      .gt("reset_at", nowIso),
    admin
      .from("tracked_accounts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", session.userId)
      .gt("reset_at", nowIso)
      .lte("reset_at", soonIso),
    admin
      .from("tracked_accounts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", session.userId)
      .lte("reset_at", nowIso),
    admin
      .from("telegram_connections")
      .select("verified")
      .eq("user_id", session.userId)
      .maybeSingle(),
  ]);

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="user"
    >
      <AccountsBoard
        initialAccounts={(accounts ?? []) as TrackedAccountRow[]}
        initialTotal={totalCount ?? 0}
        serverTimeMs={nowMs}
        telegramConnected={Boolean(tgConn?.verified)}
        summary={{
          total: totalCount ?? 0,
          active: activeCount ?? 0,
          soon: soonCount ?? 0,
          completed: completedCount ?? 0,
        }}
      />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
