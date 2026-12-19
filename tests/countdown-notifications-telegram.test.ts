import { describe, expect, it } from "vitest";
import {
  bangkokLocalInputToUtcIso,
  durationToSeconds,
  formatBangkokDateTime,
  formatDurationThai,
  getCountdownParts,
  pad2,
} from "@/lib/utils/time";
import {
  buildNotificationJobsForCycle,
  computeRetryDelaySeconds,
  sanitizeReminderOffsets,
} from "@/lib/notifications/scheduler";
import {
  buildReminderMessage,
  buildResetCompleteMessage,
  escapeTelegramHtml,
} from "@/lib/notifications/templates";
import {
  buildTelegramDeepLink,
  generateTelegramLinkToken,
  hashTelegramLinkToken,
} from "@/lib/telegram/tokens";

describe("Countdown and timezone utilities", () => {
  it("calculates countdown parts accurately and clamps expired deadlines to zero", () => {
    const now = Date.parse("2026-12-19T10:00:00Z");
    const target = "2026-12-25T22:00:00Z"; // 6d 12h later
    const parts = getCountdownParts(target, now);
    expect(parts.days).toBe(6);
    expect(parts.hours).toBe(12);
    expect(parts.minutes).toBe(0);
    expect(parts.seconds).toBe(0);
    expect(parts.isComplete).toBe(false);
    expect(pad2(parts.days)).toBe("06");

    const expired = getCountdownParts("2026-12-18T00:00:00Z", now);
    expect(expired.totalSeconds).toBe(0);
    expect(expired.isComplete).toBe(true);
  });

  it("converts Bangkok local datetime-local input to UTC and formats back", () => {
    const utcIso = bangkokLocalInputToUtcIso("2026-12-19T18:00");
    expect(utcIso).toBe("2026-12-19T11:00:00.000Z");
    expect(formatBangkokDateTime(utcIso)).toBe("19/12/2026 18:00");
  });

  it("converts durations to seconds and Thai readable labels", () => {
    const secs = durationToSeconds(6, 12, 30);
    expect(secs).toBe(6 * 86400 + 12 * 3600 + 30 * 60);
    expect(formatDurationThai(secs)).toBe("6 วัน 12 ชั่วโมง 30 นาที");
    expect(formatDurationThai(0)).toBe("เมื่อครบกำหนด");
  });
});

describe("Notification scheduler", () => {
  it("deduplicates offsets and skips reminders already in the past", () => {
    const nowMs = Date.parse("2026-12-19T10:00:00Z");
    const resetAtIso = "2026-12-19T12:00:00Z"; // 2 hours away

    const plan = buildNotificationJobsForCycle({
      userId: "u1",
      accountId: "a1",
      resetCycleId: "c1",
      resetAtIso,
      reminderOffsetsSeconds: [86400, 3600, 3600, 1800], // 1d (past), 1h (dup), 30m
      notifyAtReset: true,
      enabled: true,
      nowMs,
    });

    expect(plan.skippedPastCount).toBe(1);
    expect(plan.jobs.map((j) => j.offset_seconds)).toEqual([3600, 1800, 0]);
    expect(plan.jobs[2]?.notification_type).toBe("reset_complete");
  });

  it("returns no jobs when notifications are disabled", () => {
    const plan = buildNotificationJobsForCycle({
      userId: "u1",
      accountId: "a1",
      resetCycleId: "c1",
      resetAtIso: "2026-12-25T12:00:00Z",
      reminderOffsetsSeconds: [3600],
      notifyAtReset: true,
      enabled: false,
    });
    expect(plan.jobs).toEqual([]);
  });

  it("sanitizes offsets and applies capped exponential backoff", () => {
    expect(sanitizeReminderOffsets([-10, 0, 3600, 86400, 3600])).toEqual([
      86400, 3600,
    ]);
    expect(computeRetryDelaySeconds(1)).toBe(60);
    expect(computeRetryDelaySeconds(3)).toBe(240);
    expect(computeRetryDelaySeconds(20)).toBe(3600);
  });
});

describe("Telegram helpers and message templates", () => {
  it("generates safe one-time tokens compliant with Telegram deep links", () => {
    const { plainToken, tokenHash, expiresAtIso } = generateTelegramLinkToken();
    expect(plainToken.length).toBeLessThanOrEqual(64);
    expect(hashTelegramLinkToken(plainToken)).toBe(tokenHash);
    expect(Date.parse(expiresAtIso)).toBeGreaterThan(Date.now());
    expect(buildTelegramDeepLink("@LimitResetNotifyBot", plainToken)).toBe(
      `https://t.me/LimitResetNotifyBot?start=${encodeURIComponent(plainToken)}`
    );
  });

  it("escapes HTML and renders Thai reminder and completion messages", () => {
    expect(escapeTelegramHtml("<script>&test</script>")).toBe(
      "&lt;script&gt;&amp;test&lt;/script&gt;"
    );
    const reminder = buildReminderMessage({
      email: "test@mail.com",
      label: "Work <A>",
      offsetSeconds: 3600,
      resetAtIso: "2026-12-19T11:00:00.000Z",
    });
    expect(reminder).toContain("แจ้งเตือน Limit Reset");
    expect(reminder).toContain("19/12/2026 18:00");
    expect(reminder).toContain("Work &lt;A&gt;");

    const complete = buildResetCompleteMessage({
      email: "test@mail.com",
      resetAtIso: "2026-12-19T11:00:00.000Z",
    });
    expect(complete).toContain("ครบกำหนด Limit Reset แล้ว");
    expect(complete).toContain("ไม่ได้เป็นการรีเซตจากผู้ให้บริการภายนอกโดยอัตโนมัติ");
  });
});
