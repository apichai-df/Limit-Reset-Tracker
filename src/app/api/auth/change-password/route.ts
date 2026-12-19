import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "กรุณากรอกรหัสผ่านปัจจุบัน"),
    newPassword: z
      .string()
      .min(8, "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร")
      .max(128, "รหัสผ่านใหม่ยาวเกินไป"),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม",
    path: ["newPassword"],
  });

export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนดำเนินการ" },
        { status: 401 }
      );
    }

    const body: unknown = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue =
        parsed.error.issues[0]?.message ?? "ข้อมูลรหัสผ่านไม่ถูกต้อง";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { data: authUserData, error: authUserError } =
      await admin.auth.admin.getUserById(session.userId);

    if (authUserError || !authUserData.user?.email) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลบัญชีผู้ใช้" },
        { status: 400 }
      );
    }

    // Verify current password before permitting change
    const supabase = await createSupabaseServerClient();
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: authUserData.user.email,
      password: parsed.data.currentPassword,
    });

    if (verifyError) {
      return NextResponse.json(
        { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const { error: updateAuthError } =
      await admin.auth.admin.updateUserById(session.userId, {
        password: parsed.data.newPassword,
      });

    if (updateAuthError) {
      return NextResponse.json(
        { error: "ไม่สามารถเปลี่ยนรหัสผ่านได้ กรุณาลองใหม่อีกครั้ง" },
        { status: 500 }
      );
    }

    await admin
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", session.userId);

    return NextResponse.json({
      success: true,
      role: session.profile.role,
    });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน" },
      { status: 500 }
    );
  }
}
