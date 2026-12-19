import { getTelegramEnv } from "@/lib/env";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const DEFAULT_TIMEOUT_MS = 10_000;

export interface TelegramSendResult {
  ok: boolean;
  messageId?: number;
  error?: string;
  retryable?: boolean;
}

interface TelegramApiResponse {
  ok: boolean;
  description?: string;
  error_code?: number;
  result?: {
    message_id?: number;
    username?: string;
  };
}

/**
 * Send a message using the shared Telegram Bot token with HTML parse mode.
 */
export async function sendTelegramMessage(
  chatId: string,
  htmlText: string
): Promise<TelegramSendResult> {
  const { TELEGRAM_BOT_TOKEN } = getTelegramEnv();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${TELEGRAM_API_BASE}/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlText,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: controller.signal,
      }
    );

    const data = (await response.json()) as TelegramApiResponse;

    if (!response.ok || !data.ok) {
      const code = data.error_code ?? response.status;
      // 429 rate limit or 5xx server error are retryable; 400/403 (blocked/invalid chat) are permanent
      const retryable = code === 429 || code >= 500;
      return {
        ok: false,
        error: data.description ?? `Telegram API error (${code})`,
        retryable,
      };
    }

    return {
      ok: true,
      messageId: data.result?.message_id,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Telegram request failed";
    return {
      ok: false,
      error: message,
      retryable: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Safely verify the X-Telegram-Bot-Api-Secret-Token header using constant-time comparison.
 */
export async function verifyWebhookSecret(
  headerValue: string | null
): Promise<boolean> {
  const { TELEGRAM_WEBHOOK_SECRET } = getTelegramEnv();
  if (!headerValue) return false;

  const { timingSafeEqual } = await import("node:crypto");
  const expected = Buffer.from(TELEGRAM_WEBHOOK_SECRET, "utf8");
  const provided = Buffer.from(headerValue, "utf8");

  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}
