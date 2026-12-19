import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ProfileRow } from "@/types/database";

export interface AuthenticatedSession {
  userId: string;
  profile: ProfileRow;
}

/**
 * Load the currently authenticated active user and their profile.
 * Returns null if unauthenticated or if the user's profile is disabled.
 */
export async function getCurrentSessionUser(): Promise<AuthenticatedSession | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const admin = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select(
      "id, username, display_name, role, status, must_change_password, last_login_at, created_at, updated_at"
    )
    .eq("id", user.id)
    .single<ProfileRow>();

  if (profileError || !profile || profile.status !== "active") {
    return null;
  }

  return {
    userId: user.id,
    profile,
  };
}

/**
 * Require an active authenticated user for Server Components / Pages.
 * Redirects to /login if unauthenticated/disabled, or /change-password if required.
 */
export async function requireActiveUser(options?: {
  allowMustChangePassword?: boolean;
}): Promise<AuthenticatedSession> {
  const session = await getCurrentSessionUser();
  if (!session) {
    redirect("/login");
  }

  if (
    !options?.allowMustChangePassword &&
    session.profile.must_change_password
  ) {
    redirect("/change-password");
  }

  return session;
}

/**
 * Require an active administrator for Admin Server Components / Pages.
 */
export async function requireActiveAdmin(): Promise<AuthenticatedSession> {
  const session = await requireActiveUser();
  if (session.profile.role !== "admin") {
    redirect("/dashboard");
  }
  return session;
}
