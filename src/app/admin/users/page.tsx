import { Suspense } from "react";
import { requireActiveAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  UsersManager,
  type AdminUserListItem,
} from "@/components/admin/users-manager";
import { PageSkeleton } from "@/components/ui/page-skeleton";

async function AdminUsersContent() {
  const session = await requireActiveAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: profiles }, { data: connections }] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, username, display_name, role, status, last_login_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    admin.from("telegram_connections").select("user_id, verified"),
  ]);

  const tgSet = new Set(
    (connections ?? []).filter((c) => c.verified).map((c) => c.user_id)
  );

  const users: AdminUserListItem[] = (profiles ?? []).map((p) => ({
    id: p.id,
    username: p.username,
    display_name: p.display_name,
    role: p.role as "admin" | "user",
    status: p.status as "active" | "disabled",
    last_login_at: p.last_login_at,
    created_at: p.created_at,
    telegram_connected: tgSet.has(p.id),
  }));

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="admin"
    >
      <UsersManager initialUsers={users} />
    </AppShell>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminUsersContent />
    </Suspense>
  );
}
