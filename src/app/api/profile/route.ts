import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const profileSchema = z.object({
  displayName: z.string().min(1, "กรุณากรอกชื่อที่แสดง").max(80),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body: unknown = await request.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("profiles")
      .update({ display_name: parsed.data.displayName.trim() })
      .eq("id", auth.session.userId);

    if (error) {
      return NextResponse.json(
        { error: "ไม่สามารถบันทึกโปรไฟล์ได้" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการบันทึกโปรไฟล์" },
      { status: 500 }
    );
  }
}
