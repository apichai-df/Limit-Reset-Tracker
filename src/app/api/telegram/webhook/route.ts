import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  sendTelegramMessage,
  verifyWebhookSecret,
} from "@/lib/telegram/client";
import { hashTelegramLinkToken } from "@/lib/telegram/tokens";

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: {
      id: number;
      type: string;
    };
    from?: {
      id: number;
      username?: string;
    };
  };
}

export async function POST(request: NextRequest) {
  try {
    const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
    const isValid = await verifyWebhookSecret(secretHeader);
    if (!isValid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const update = (await request.json()) as TelegramUpdate;
    if (typeof update.update_id !== "number") {
      return NextResponse.json({ ok: true });
    }

    const admin = createSupabaseAdminClient();

    // Deduplicate repeated Telegram webhook deliveries via update_id
    const { error: dedupError } = await admin
      .from("telegram_processed_updates")
      .insert({ update_id: update.update_id });

    if (dedupError) {
      // Already processed
      return NextResponse.json({ ok: true });
    }

    const message = update.message;
    if (!message || !message.text || message.chat.type !== "private") {
      return NextResponse.json({ ok: true });
    }

    const chatId = String(message.chat.id);
    const telegramUserId = message.from ? String(message.from.id) : null;
    const telegramUsername = message.from?.username ?? null;
    const text = message.text.trim();

    if (text.startsWith("/start")) {
      const parts = text.split(/\s+/);
      const plainToken = parts[1]?.trim();

      if (!plainToken) {
        await sendTelegramMessage(
          chatId,
          [
            "👋 ยินดีต้อนรับสู่ <b>Limit Reset Tracker Bot</b>",
            "",
            "กรุณาเข้าสู่ระบบเว็บไซต์ ไปที่หน้า <b>ตั้งค่า Telegram</b> และกดปุ่ม <b>เชื่อมต่อ Telegram</b> เพื่อผูกบัญชีของคุณอย่างปลอดภัย",
          ].join("\n")
        );
        return NextResponse.json({ ok: true });
      }

      const tokenHash = hashTelegramLinkToken(plainToken);
      const nowIso = new Date().toISOString();

      const { data: tokenRow } = await admin
        .from("telegram_link_tokens")
        .select("id, user_id, expires_at, used_at")
        .eq("token_hash", tokenHash)
        .maybeSingle();

      if (
        !tokenRow ||
        tokenRow.used_at !== null ||
        Date.parse(tokenRow.expires_at) <= Date.now()
      ) {
        await sendTelegramMessage(
          chatId,
          "⚠️ ลิงก์เชื่อมต่อไม่ถูกต้อง ถูกใช้งานไปแล้ว หรือหมดอายุ (เกิน 10 นาที)\nกรุณาขอลิงก์ใหม่จากหน้าเว็บตั้งค่า Telegram"
        );
        return NextResponse.json({ ok: true });
      }

      // Check if this Telegram chat is already linked to a different user
      const { data: existingChat } = await admin
        .from("telegram_connections")
        .select("user_id")
        .eq("telegram_chat_id", chatId)
        .maybeSingle();

      if (existingChat && existingChat.user_id !== tokenRow.user_id) {
        await sendTelegramMessage(
          chatId,
          "⚠️ บัญชี Telegram นี้ถูกเชื่อมต่อกับผู้ใช้อื่นอยู่แล้ว กรุณายกเลิกการเชื่อมต่อจากบัญชีเดิมก่อน"
        );
        return NextResponse.json({ ok: true });
      }

      // Mark token used atomically
      const { data: consumed } = await admin
        .from("telegram_link_tokens")
        .update({ used_at: nowIso })
        .eq("id", tokenRow.id)
        .is("used_at", null)
        .select("id")
        .maybeSingle();

      if (!consumed) {
        await sendTelegramMessage(
          chatId,
          "⚠️ โทเคนนี้ถูกใช้งานไปแล้ว กรุณาขอลิงก์ใหม่"
        );
        return NextResponse.json({ ok: true });
      }

      await admin.from("telegram_connections").upsert(
        {
          user_id: tokenRow.user_id,
          telegram_chat_id: chatId,
          telegram_user_id: telegramUserId,
          telegram_username: telegramUsername,
          verified: true,
          enabled: true,
          connected_at: nowIso,
        },
        { onConflict: "user_id" }
      );

      await sendTelegramMessage(
        chatId,
        [
          "✅ <b>เชื่อมต่อ Telegram สำเร็จแล้ว!</b>",
          "",
          "คุณจะได้รับการแจ้งเตือนล่วงหน้าและเมื่อครบกำหนดรีเซตสำหรับบัญชีของคุณเท่านั้น",
          "พิมพ์ /status เพื่อตรวจสอบสถานะ หรือ /help เพื่อดูคำสั่งที่ใช้ได้",
        ].join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/help")) {
      await sendTelegramMessage(
        chatId,
        [
          "📖 <b>คำสั่งที่ใช้ได้</b>",
          "/start - เริ่มใช้งานและเชื่อมต่อบัญชี",
          "/status - ตรวจสอบสถานะการเชื่อมต่อ",
          "/help - แสดงวิธีใช้งาน",
        ].join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/status")) {
      const { data: conn } = await admin
        .from("telegram_connections")
        .select("user_id, verified, enabled")
        .eq("telegram_chat_id", chatId)
        .maybeSingle();

      if (!conn || !conn.verified) {
        await sendTelegramMessage(
          chatId,
          "ℹ️ Telegram นี้ยังไม่ได้เชื่อมต่อกับบัญชีผู้ใช้ใด กรุณาเชื่อมต่อผ่านหน้าเว็บไซต์"
        );
        return NextResponse.json({ ok: true });
      }

      const { data: profile } = await admin
        .from("profiles")
        .select("username")
        .eq("id", conn.user_id)
        .maybeSingle();

      await sendTelegramMessage(
        chatId,
        [
          "📡 <b>สถานะการเชื่อมต่อ</b>",
          `👤 ผู้ใช้: ${profile?.username ?? "-"}`,
          `🔔 การแจ้งเตือน: ${conn.enabled ? "เปิดใช้งาน" : "ปิดชั่วคราว"}`,
        ].join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
