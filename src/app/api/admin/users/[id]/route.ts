import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAdminAuditLog } from "@/lib/admin/audit";

const updateUserSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  role: z.enum(["admin", "user"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  resetPassword: z.string().min(8).max(128).optional(),
});

async function countOtherActiveAdmins(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  excludeUserId: string
): Promise<number> {
  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin")
    .eq("status", "active")
    .neq("id", excludeUserId);
  return count ?? 0;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: target, error: targetError } = await admin
      .from("profiles")
      .select("id, username, role, status")
      .eq("id", id)
      .single();

    if (targetError || !target) {
      return NextResponse.json({ error: "ไม่พบผู้ใช้นี้" }, { status: 404 });
    }

    const willDemoteOrDisable =
      target.role === "admin" &&
      target.status === "active" &&
      (parsed.data.role === "user" || parsed.data.status === "disabled");

    if (willDemoteOrDisable) {
      const otherAdmins = await countOtherActiveAdmins(admin, id);
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: "ไม่สามารถปิดใช้งานหรือลดสิทธิ์ผู้ดูแลระบบคนสุดท้ายได้" },
          { status: 400 }
        );
      }
    }

    const profileUpdates: Record<string, unknown> = {};
    if (parsed.data.displayName !== undefined) {
      profileUpdates.display_name = parsed.data.displayName.trim();
    }
    if (parsed.data.role !== undefined) {
      profileUpdates.role = parsed.data.role;
    }
    if (parsed.data.status !== undefined) {
      profileUpdates.status = parsed.data.status;
    }
    if (parsed.data.resetPassword !== undefined) {
      profileUpdates.must_change_password = true;
    }

    if (parsed.data.resetPassword !== undefined) {
      const { error: pwError } = await admin.auth.admin.updateUserById(id, {
        password: parsed.data.resetPassword,
      });
      if (pwError) {
        return NextResponse.json(
          { error: "ไม่สามารถรีเซตรหัสผ่านได้" },
          { status: 500 }
        );
      }
    }

    if (parsed.data.status !== undefined) {
      const isDisabled = parsed.data.status === "disabled";
      await admin.auth.admin.updateUserById(id, {
        ban_duration: isDisabled ? "876000h" : "none",
      });
      if (isDisabled) {
        await admin.auth.admin.signOut(id, "global").catch(() => {});
      }
    }

    if (Object.keys(profileUpdates).length > 0) {
      const { error: updateError } = await admin
        .from("profiles")
        .update(profileUpdates)
        .eq("id", id);

      if (updateError) {
        return NextResponse.json(
          { error: "ไม่สามารถอัปเดตข้อมูลผู้ใช้ได้" },
          { status: 500 }
        );
      }
    }

    await recordAdminAuditLog({
      adminUserId: auth.session.userId,
      action: parsed.data.resetPassword
        ? "user.reset_password"
        : parsed.data.status === "disabled"
          ? "user.disable"
          : parsed.data.status === "active"
            ? "user.enable"
            : "user.update",
      targetUserId: id,
      details: {
        username: target.username,
        changedFields: Object.keys(profileUpdates),
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการอัปเดตผู้ใช้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: target, error: targetError } = await admin
      .from("profiles")
      .select("id, username, role, status")
      .eq("id", id)
      .single();

    if (targetError || !target) {
      return NextResponse.json({ error: "ไม่พบผู้ใช้นี้" }, { status: 404 });
    }

    if (target.role === "admin" && target.status === "active") {
      const otherAdmins = await countOtherActiveAdmins(admin, id);
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: "ไม่สามารถลบผู้ดูแลระบบคนสุดท้ายได้" },
          { status: 400 }
        );
      }
    }

    // Cancel pending jobs before cascading delete
    await admin
      .from("notification_jobs")
      .update({ status: "cancelled" })
      .eq("user_id", id)
      .in("status", ["pending", "failed"]);

    const { error: deleteError } = await admin.auth.admin.deleteUser(id);
    if (deleteError) {
      return NextResponse.json(
        { error: "ไม่สามารถลบผู้ใช้ได้" },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminUserId: auth.session.userId,
      action: "user.delete",
      targetUserId: null,
      details: { deleted_user_id: id, username: target.username },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการลบผู้ใช้" },
      { status: 500 }
    );
  }
}
