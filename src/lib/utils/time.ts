export const BANGKOK_TIMEZONE = "Asia/Bangkok";
export const MAX_RESET_DURATION_SECONDS = 365 * 24 * 60 * 60; // 365 days

/**
 * Return current server timestamp in epoch milliseconds.
 */
export function getCurrentTimestampMs(): number {
  return Date.now();
}

export interface CountdownParts {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isComplete: boolean;
  isSoon: boolean;
}

/**
 * Calculate remaining countdown parts from an absolute reset_at timestamp.
 * Never returns negative values.
 */
export function getCountdownParts(
  resetAtIso: string,
  nowMs: number = Date.now(),
  soonThresholdSeconds: number = 24 * 60 * 60
): CountdownParts {
  const targetMs = Date.parse(resetAtIso);
  if (Number.isNaN(targetMs)) {
    return {
      totalSeconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isComplete: true,
      isSoon: false,
    };
  }

  const totalSeconds = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalSeconds,
    days,
    hours,
    minutes,
    seconds,
    isComplete: totalSeconds === 0,
    isSoon: totalSeconds > 0 && totalSeconds <= soonThresholdSeconds,
  };
}

/**
 * Pad a number to at least 2 digits.
 */
export function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

/**
 * Convert days, hours, and minutes to total seconds.
 */
export function durationToSeconds(
  days: number,
  hours: number,
  minutes: number
): number {
  const d = Math.max(0, Math.floor(days));
  const h = Math.max(0, Math.floor(hours));
  const m = Math.max(0, Math.floor(minutes));
  return d * 86_400 + h * 3_600 + m * 60;
}

/**
 * Convert seconds into a readable Thai duration label (e.g., "6 วัน 12 ชั่วโมง").
 */
export function formatDurationThai(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return "เมื่อครบกำหนด";

  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);
  const seconds = safe % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} วัน`);
  if (hours > 0) parts.push(`${hours} ชั่วโมง`);
  if (minutes > 0) parts.push(`${minutes} นาที`);
  if (parts.length === 0 && seconds > 0) parts.push(`${seconds} วินาที`);

  return parts.join(" ");
}

/**
 * Format a UTC ISO timestamp in Asia/Bangkok timezone as DD/MM/YYYY HH:mm.
 */
export function formatBangkokDateTime(
  isoString: string | null | undefined
): string {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: BANGKOK_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`;
}

/**
 * Convert a local Bangkok datetime-local input string (YYYY-MM-DDTHH:mm) to UTC ISO string.
 * Asia/Bangkok is fixed at UTC+07:00 (no DST).
 */
export function bangkokLocalInputToUtcIso(localValue: string): string | null {
  const trimmed = localValue.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const isoWithOffset = `${trimmed}:00+07:00`;
  const parsed = new Date(isoWithOffset);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}
