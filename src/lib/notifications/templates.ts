import { formatBangkokDateTime, formatDurationThai } from "@/lib/utils/time";

/**
 * Escape HTML special characters for Telegram HTML parse_mode.
 */
export function escapeTelegramHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Format Thai reminder notification message (safe HTML).
 */
export function buildReminderMessage(params: {
  email: string;
  label?: string | null;
  offsetSeconds: number;
  resetAtIso: string;
}): string {
  const safeEmail = escapeTelegramHtml(params.email);
  const safeLabel = params.label ? ` (${escapeTelegramHtml(params.label)})` : "";
  const remaining = formatDurationThai(params.offsetSeconds);
  const resetDateText = formatBangkokDateTime(params.resetAtIso);

  return [
    "⏰ <b>แจ้งเตือน Limit Reset</b>",
    "",
    `📧 บัญชี: <code>${safeEmail}</code>${safeLabel}`,
    `⌛ เหลือเวลา: ${remaining}`,
    `📅 กำหนดรีเซต: ${resetDateText} น.`,
    "",
    "🔔 Limit Reset Tracker",
  ].join("\n");
}

/**
 * Format Thai reset-completed notification message (safe HTML).
 */
export function buildResetCompleteMessage(params: {
  email: string;
  label?: string | null;
  resetAtIso: string;
}): string {
  const safeEmail = escapeTelegramHtml(params.email);
  const safeLabel = params.label ? ` (${escapeTelegramHtml(params.label)})` : "";
  const resetDateText = formatBangkokDateTime(params.resetAtIso);

  return [
    "✅ <b>ครบกำหนด Limit Reset แล้ว</b>",
    "",
    `📧 บัญชี: <code>${safeEmail}</code>${safeLabel}`,
    `🕒 เวลาที่กำหนด: ${resetDateText} น.`,
    "✅ สถานะ: ครบกำหนดแล้ว",
    "",
    "ℹ️ นี่คือการแจ้งเตือนตามเวลาที่ผู้ใช้ตั้งไว้ ไม่ได้เป็นการรีเซตจากผู้ให้บริการภายนอกโดยอัตโนมัติ",
    "",
    "🔔 Limit Reset Tracker",
  ].join("\n");
}

/**
 * Format Thai test notification message.
 */
export function buildTestMessage(username: string): string {
  const safeUsername = escapeTelegramHtml(username);
  return [
    "🧪 <b>ทดสอบการแจ้งเตือนสำเร็จ</b>",
    "",
    `👤 บัญชีผู้ใช้: ${safeUsername}`,
    "✅ Telegram ของคุณเชื่อมต่อกับ Limit Reset Tracker เรียบร้อยแล้ว",
    "",
    `🕒 เวลาทดสอบ: ${formatBangkokDateTime(new Date().toISOString())} น.`,
  ].join("\n");
}
