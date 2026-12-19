import { randomUUID } from "node:crypto";

export const USERNAME_REGEX = /^[a-z0-9_.-]{3,32}$/;
export const INTERNAL_AUTH_DOMAIN = "internal.limitreset.local";

/**
 * Normalize a username by trimming whitespace and converting to lowercase.
 */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

/**
 * Validate username format (3-32 chars: lowercase letters, digits, _, ., -).
 */
export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

/**
 * Generate an internal, controlled-namespace authentication email for Supabase Auth.
 * Never expose this identifier to normal users.
 */
export function generateInternalAuthEmail(): string {
  return `u.${randomUUID()}@${INTERNAL_AUTH_DOMAIN}`;
}
