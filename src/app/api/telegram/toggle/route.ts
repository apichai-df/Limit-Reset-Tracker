import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const toggleSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body: unknown = await request.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("telegram_connections")
      .update({ enabled: parsed.data.enabled })
      .eq("user_id", auth.session.userId);

    if (error) {
      return NextResponse.json(
        { error: "ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, enabled: parsed.data.enabled });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการอัปเดต" },
      { status: 500 }
    );
  }
}
