import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("telegram_connections")
    .delete()
    .eq("user_id", auth.session.userId);

  if (error) {
    return NextResponse.json(
      { error: "ไม่สามารถยกเลิกการเชื่อมต่อ Telegram ได้" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
