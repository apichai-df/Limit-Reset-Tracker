import { describe, expect, it } from "vitest";
import {
  INTERNAL_AUTH_DOMAIN,
  generateInternalAuthEmail,
  isValidUsername,
  normalizeUsername,
} from "@/lib/auth/username";
import { checkRateLimit, resetRateLimit } from "@/lib/security/rate-limit";

describe("Username auth helpers", () => {
  it("normalizes usernames by trimming and lowercasing", () => {
    expect(normalizeUsername("  SomChai_01  ")).toBe("somchai_01");
  });

  it("validates allowed username formats", () => {
    expect(isValidUsername("somchai")).toBe(true);
    expect(isValidUsername("admin.01-test_2")).toBe(true);
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("bad user")).toBe(false);
    expect(isValidUsername("user@domain.com")).toBe(false);
  });

  it("generates unique internal emails in controlled domain", () => {
    const email1 = generateInternalAuthEmail();
    const email2 = generateInternalAuthEmail();
    expect(email1).not.toBe(email2);
    expect(email1.endsWith(`@${INTERNAL_AUTH_DOMAIN}`)).toBe(true);
  });
});

describe("Rate limiter", () => {
  it("blocks requests after exceeding maxAttempts and resets properly", () => {
    const key = "test:ip:user";
    const now = 1_000_000;
    expect(checkRateLimit(key, 3, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000, now + 100).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000, now + 200).allowed).toBe(true);

    const blocked = checkRateLimit(key, 3, 60_000, now + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    resetRateLimit(key);
    expect(checkRateLimit(key, 3, 60_000, now + 400).allowed).toBe(true);
  });
});
