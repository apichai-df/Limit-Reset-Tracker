import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendTelegramMessage } from "@/lib/telegram/client";
import { buildTestMessage } from "@/lib/notifications/templates";

export async function POST() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const admin = createSupabaseAdminClient();
  const { data: conn } = await admin
    .from("telegram_connections")
    .select("telegram_chat_id, verified")
    .eq("user_id", auth.session.userId)
    .maybeSingle();

  if (!conn?.verified || !conn.telegram_chat_id) {
    return NextResponse.json(
      { error: "กรุณาเชื่อมต่อ Telegram ก่อนส่งข้อความทดสอบ" },
      { status: 400 }
    );
  }

  const result = await sendTelegramMessage(
    conn.telegram_chat_id,
    buildTestMessage(auth.session.profile.username)
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: `ส่งข้อความทดสอบไม่สำเร็จ: ${result.error ?? "Unknown error"}` },
      { status: 502 }
    );
  }

  return NextResponse.json({ success: true });
}
