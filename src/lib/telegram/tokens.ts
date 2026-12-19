import { randomBytes, createHash } from "node:crypto";

export const TELEGRAM_LINK_TTL_MINUTES = 10;

/**
 * Generate a URL-safe cryptographically secure one-time linking token
 * compliant with Telegram deep-link payload limits (max 64 chars, A-Z a-z 0-9 _ -).
 */
export function generateTelegramLinkToken(): {
  plainToken: string;
  tokenHash: string;
  expiresAtIso: string;
} {
  // 24 random bytes -> 32 base64url chars (well within Telegram 64-char limit)
  const plainToken = randomBytes(24).toString("base64url");
  const tokenHash = hashTelegramLinkToken(plainToken);
  const expiresAtIso = new Date(
    Date.now() + TELEGRAM_LINK_TTL_MINUTES * 60 * 1000
  ).toISOString();

  return { plainToken, tokenHash, expiresAtIso };
}

/**
 * Hash a Telegram linking token using SHA-256 before storing or querying.
 */
export function hashTelegramLinkToken(plainToken: string): string {
  return createHash("sha256").update(plainToken).digest("hex");
}

/**
 * Build a Telegram Bot deep link URL for starting the bot with a one-time token.
 */
export function buildTelegramDeepLink(
  botUsername: string,
  plainToken: string
): string {
  const cleanBot = botUsername.replace(/^@/, "").trim();
  return `https://t.me/${cleanBot}?start=${encodeURIComponent(plainToken)}`;
}
