import type { NotificationType } from "@/types/database";

export interface PlannedNotificationJob {
  user_id: string;
  account_id: string;
  reset_cycle_id: string;
  notification_type: NotificationType;
  offset_seconds: number;
  scheduled_at: string;
  status: "pending";
}

export interface ScheduleBuildResult {
  jobs: PlannedNotificationJob[];
  skippedPastCount: number;
}

/**
 * Deduplicate and sanitize positive reminder offsets (seconds).
 */
export function sanitizeReminderOffsets(offsets: number[]): number[] {
  const unique = new Set<number>();
  for (const value of offsets) {
    const rounded = Math.floor(value);
    if (Number.isFinite(rounded) && rounded > 0 && rounded <= 365 * 86_400) {
      unique.add(rounded);
    }
  }
  return Array.from(unique).sort((a, b) => b - a);
}

/**
 * Build pending notification jobs for a single reset cycle.
 * Skips reminder events whose scheduled time is already in the past to prevent floods.
 */
export function buildNotificationJobsForCycle(params: {
  userId: string;
  accountId: string;
  resetCycleId: string;
  resetAtIso: string;
  reminderOffsetsSeconds: number[];
  notifyAtReset: boolean;
  enabled: boolean;
  nowMs?: number;
}): ScheduleBuildResult {
  if (!params.enabled) {
    return { jobs: [], skippedPastCount: 0 };
  }

  const nowMs = params.nowMs ?? Date.now();
  const resetAtMs = Date.parse(params.resetAtIso);
  if (Number.isNaN(resetAtMs)) {
    return { jobs: [], skippedPastCount: 0 };
  }

  const jobs: PlannedNotificationJob[] = [];
  let skippedPastCount = 0;

  const uniqueOffsets = sanitizeReminderOffsets(params.reminderOffsetsSeconds);

  for (const offsetSeconds of uniqueOffsets) {
    const scheduledMs = resetAtMs - offsetSeconds * 1000;
    if (scheduledMs <= nowMs) {
      skippedPastCount += 1;
      continue;
    }

    jobs.push({
      user_id: params.userId,
      account_id: params.accountId,
      reset_cycle_id: params.resetCycleId,
      notification_type: "reminder",
      offset_seconds: offsetSeconds,
      scheduled_at: new Date(scheduledMs).toISOString(),
      status: "pending",
    });
  }

  if (params.notifyAtReset) {
    if (resetAtMs > nowMs) {
      jobs.push({
        user_id: params.userId,
        account_id: params.accountId,
        reset_cycle_id: params.resetCycleId,
        notification_type: "reset_complete",
        offset_seconds: 0,
        scheduled_at: new Date(resetAtMs).toISOString(),
        status: "pending",
      });
    } else {
      skippedPastCount += 1;
    }
  }

  return { jobs, skippedPastCount };
}

/**
 * Compute exponential backoff retry delay in seconds (capped at 1 hour).
 */
export function computeRetryDelaySeconds(attemptCount: number): number {
  const safeAttempt = Math.max(1, Math.floor(attemptCount));
  const delay = 60 * 2 ** (safeAttempt - 1);
  return Math.min(delay, 3600);
}
