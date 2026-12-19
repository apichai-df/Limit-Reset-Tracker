import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getCronEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendTelegramMessage } from "@/lib/telegram/client";
import {
  buildReminderMessage,
  buildResetCompleteMessage,
} from "@/lib/notifications/templates";
import { computeRetryDelaySeconds } from "@/lib/notifications/scheduler";
import type { NotificationJobRow } from "@/types/database";

const MAX_BATCH_SIZE = 20;
const MAX_ATTEMPTS = 5;

function verifyCronSecret(request: NextRequest): boolean {
  try {
    const { CRON_SECRET } = getCronEnv();
    const authHeader = request.headers.get("authorization");
    const providedRaw = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : request.headers.get("x-cron-secret")?.trim() ?? "";

    if (!providedRaw) return false;

    const expected = Buffer.from(CRON_SECRET, "utf8");
    const provided = Buffer.from(providedRaw, "utf8");
    if (expected.length !== provided.length) return false;
    return timingSafeEqual(expected, provided);
  } catch {
    return false;
  }
}

async function processDueNotifications(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();

  // Atomically claim a bounded batch of due jobs (FOR UPDATE SKIP LOCKED)
  const { data: claimed, error: claimError } = await admin.rpc(
    "claim_due_notification_jobs",
    {
      p_batch_size: MAX_BATCH_SIZE,
      p_lease_seconds: 120,
    }
  );

  if (claimError) {
    return NextResponse.json(
      { error: "Failed to claim due notification jobs" },
      { status: 500 }
    );
  }

  const jobs = (claimed ?? []) as NotificationJobRow[];
  if (jobs.length === 0) {
    return NextResponse.json({
      processed: 0,
      sent: 0,
      failed: 0,
      cancelled: 0,
    });
  }

  let sent = 0;
  let failed = 0;
  let cancelled = 0;

  for (const job of jobs) {
    // 1. Verify account still exists, belongs to user, and matches current reset_cycle_id
    const { data: account } = await admin
      .from("tracked_accounts")
      .select("id, user_id, email, label, reset_at, reset_cycle_id")
      .eq("id", job.account_id)
      .eq("user_id", job.user_id)
      .maybeSingle();

    if (!account || account.reset_cycle_id !== job.reset_cycle_id) {
      await admin
        .from("notification_jobs")
        .update({
          status: "cancelled",
          last_error: "Cycle outdated or account deleted",
        })
        .eq("id", job.id);
      cancelled += 1;
      continue;
    }

    // 2. Verify user is active and notification preference is enabled
    const [{ data: profile }, { data: pref }, { data: tgConn }] =
      await Promise.all([
        admin
          .from("profiles")
          .select("status")
          .eq("id", job.user_id)
          .maybeSingle(),
        admin
          .from("notification_preferences")
          .select("enabled, notify_at_reset")
          .eq("account_id", job.account_id)
          .maybeSingle(),
        admin
          .from("telegram_connections")
          .select("telegram_chat_id, verified, enabled")
          .eq("user_id", job.user_id)
          .maybeSingle(),
      ]);

    if (
      profile?.status !== "active" ||
      pref?.enabled === false ||
      (job.notification_type === "reset_complete" &&
        pref?.notify_at_reset === false)
    ) {
      await admin
        .from("notification_jobs")
        .update({
          status: "cancelled",
          last_error: "User disabled or notifications turned off",
        })
        .eq("id", job.id);
      cancelled += 1;
      continue;
    }

    if (!tgConn?.verified || !tgConn.enabled || !tgConn.telegram_chat_id) {
      await admin
        .from("notification_jobs")
        .update({
          status: "cancelled",
          last_error: "Telegram not connected or disabled",
        })
        .eq("id", job.id);
      cancelled += 1;
      continue;
    }

    // 3. Build message using verified owner's account info
    const htmlMessage =
      job.notification_type === "reset_complete"
        ? buildResetCompleteMessage({
            email: account.email,
            label: account.label,
            resetAtIso: account.reset_at,
          })
        : buildReminderMessage({
            email: account.email,
            label: account.label,
            offsetSeconds: Number(job.offset_seconds),
            resetAtIso: account.reset_at,
          });

    // 4. Send via shared Telegram bot
    const sendResult = await sendTelegramMessage(
      tgConn.telegram_chat_id,
      htmlMessage
    );

    const nowIso = new Date().toISOString();

    if (sendResult.ok) {
      await Promise.all([
        admin
          .from("notification_jobs")
          .update({
            status: "sent",
            sent_at: nowIso,
            last_error: null,
          })
          .eq("id", job.id),
        admin.from("notification_history").insert({
          user_id: job.user_id,
          account_id: job.account_id,
          account_email: account.email,
          reset_cycle_id: job.reset_cycle_id,
          notification_type: job.notification_type,
          scheduled_at: job.scheduled_at,
          message: htmlMessage,
          status: "sent",
          error_message: null,
          sent_at: nowIso,
        }),
      ]);
      sent += 1;
    } else {
      const canRetry =
        Boolean(sendResult.retryable) && job.attempt_count < MAX_ATTEMPTS;
      const nextAttemptAt = canRetry
        ? new Date(
            Date.now() + computeRetryDelaySeconds(job.attempt_count) * 1000
          ).toISOString()
        : null;

      await Promise.all([
        admin
          .from("notification_jobs")
          .update({
            status: "failed",
            next_attempt_at: nextAttemptAt,
            last_error: sendResult.error ?? "Delivery failed",
          })
          .eq("id", job.id),
        admin.from("notification_history").insert({
          user_id: job.user_id,
          account_id: job.account_id,
          account_email: account.email,
          reset_cycle_id: job.reset_cycle_id,
          notification_type: job.notification_type,
          scheduled_at: job.scheduled_at,
          message: htmlMessage,
          status: "failed",
          error_message: sendResult.error ?? "Delivery failed",
          sent_at: nowIso,
        }),
      ]);
      failed += 1;
    }
  }

  return NextResponse.json({
    processed: jobs.length,
    sent,
    failed,
    cancelled,
  });
}

export async function GET(request: NextRequest) {
  return processDueNotifications(request);
}

export async function POST(request: NextRequest) {
  return processDueNotifications(request);
}
