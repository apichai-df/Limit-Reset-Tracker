import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface AuditLogInput {
  adminUserId: string;
  action: string;
  targetUserId?: string | null;
  details?: Record<string, unknown>;
}

/**
 * Persist an administrative action into admin_audit_logs.
 */
export async function recordAdminAuditLog(
  input: AuditLogInput
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("admin_audit_logs").insert({
    admin_user_id: input.adminUserId,
    action: input.action,
    target_user_id: input.targetUserId ?? null,
    details: input.details ?? {},
  });

  if (error) {
    console.error("Failed to record admin audit log:", error.message);
  }
}
