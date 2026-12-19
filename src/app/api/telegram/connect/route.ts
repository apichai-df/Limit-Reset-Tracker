import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getTelegramEnv } from "@/lib/env";
import {
  buildTelegramDeepLink,
  generateTelegramLinkToken,
  TELEGRAM_LINK_TTL_MINUTES,
} from "@/lib/telegram/tokens";

export async function POST() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { TELEGRAM_BOT_USERNAME } = getTelegramEnv();
    const { plainToken, tokenHash, expiresAtIso } =
      generateTelegramLinkToken();

    const admin = createSupabaseAdminClient();

    // Invalidate previous unused tokens for this user
    await admin
      .from("telegram_link_tokens")
      .delete()
      .eq("user_id", auth.session.userId)
      .is("used_at", null);

    const { error } = await admin.from("telegram_link_tokens").insert({
      user_id: auth.session.userId,
      token_hash: tokenHash,
      expires_at: expiresAtIso,
    });

    if (error) {
      return NextResponse.json(
        { error: "ไม่สามารถสร้างลิงก์เชื่อมต่อ Telegram ได้" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      deepLink: buildTelegramDeepLink(TELEGRAM_BOT_USERNAME, plainToken),
      botUsername: TELEGRAM_BOT_USERNAME.replace(/^@/, ""),
      expiresAt: expiresAtIso,
      ttlMinutes: TELEGRAM_LINK_TTL_MINUTES,
    });
  } catch {
    return NextResponse.json(
      { error: "ระบบยังไม่ได้ตั้งค่า Telegram Bot บนเซิร์ฟเวอร์" },
      { status: 503 }
    );
  }
}
