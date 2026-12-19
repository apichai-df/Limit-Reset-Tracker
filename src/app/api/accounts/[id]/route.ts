import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { requireApiUser } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  bangkokLocalInputToUtcIso,
  durationToSeconds,
  MAX_RESET_DURATION_SECONDS,
} from "@/lib/utils/time";
import {
  buildNotificationJobsForCycle,
  sanitizeReminderOffsets,
} from "@/lib/notifications/scheduler";

const updateAccountSchema = z.object({
  email: z.string().email("รูปแบบอีเมลไม่ถูกต้อง").max(255).optional(),
  label: z.string().max(100).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  updateSchedule: z.boolean().optional(),
  mode: z.enum(["duration", "exact"]).optional(),
  days: z.number().int().min(0).max(365).optional(),
  hours: z.number().int().min(0).max(23).optional(),
  minutes: z.number().int().min(0).max(59).optional(),
  exactDateTime: z.string().optional(),
  notificationsEnabled: z.boolean().optional(),
  notifyAtReset: z.boolean().optional(),
  reminderOffsetsSeconds: z.array(z.number().int().positive()).max(20).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data: account, error } = await admin
    .from("tracked_accounts")
    .select(
      "id, user_id, email, label, notes, reset_duration_seconds, reset_at, reset_cycle_id, created_at, updated_at"
    )
    .eq("id", id)
    .eq("user_id", auth.session.userId)
    .single();

  if (error || !account) {
    return NextResponse.json({ error: "ไม่พบบัญชีนี้" }, { status: 404 });
  }

  const [{ data: preference }, { data: intervals }] = await Promise.all([
    admin
      .from("notification_preferences")
      .select("notify_at_reset, enabled")
      .eq("account_id", id)
      .maybeSingle(),
    admin
      .from("reminder_intervals")
      .select("offset_seconds, enabled")
      .eq("account_id", id)
      .order("offset_seconds", { ascending: false }),
  ]);

  return NextResponse.json({
    account,
    preference: preference ?? { notify_at_reset: true, enabled: true },
    reminderOffsetsSeconds: (intervals ?? [])
      .filter((i) => i.enabled)
      .map((i) => Number(i.offset_seconds)),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: existing, error: findError } = await admin
      .from("tracked_accounts")
      .select(
        "id, user_id, email, reset_duration_seconds, reset_at, reset_cycle_id"
      )
      .eq("id", id)
      .eq("user_id", auth.session.userId)
      .single();

    if (findError || !existing) {
      return NextResponse.json({ error: "ไม่พบบัญชีนี้" }, { status: 404 });
    }

    const nowMs = Date.now();
    const updates: Record<string, unknown> = {};
    if (parsed.data.email !== undefined) {
      updates.email = parsed.data.email.trim().toLowerCase();
    }
    if (parsed.data.label !== undefined) {
      updates.label = parsed.data.label?.trim() || null;
    }
    if (parsed.data.notes !== undefined) {
      updates.notes = parsed.data.notes?.trim() || null;
    }

    let nextResetCycleId = existing.reset_cycle_id;
    let nextResetAtIso = existing.reset_at;
    let cycleChanged = false;

    if (parsed.data.updateSchedule && parsed.data.mode) {
      if (parsed.data.mode === "duration") {
        const dur = durationToSeconds(
          parsed.data.days ?? 0,
          parsed.data.hours ?? 0,
          parsed.data.minutes ?? 0
        );
        if (dur <= 0 || dur > MAX_RESET_DURATION_SECONDS) {
          return NextResponse.json(
            { error: "ระยะเวลารีเซตต้องอยู่ระหว่าง 1 นาที ถึง 365 วัน" },
            { status: 400 }
          );
        }
        nextResetAtIso = new Date(nowMs + dur * 1000).toISOString();
        updates.reset_duration_seconds = dur;
        updates.reset_at = nextResetAtIso;
      } else {
        const converted = parsed.data.exactDateTime
          ? bangkokLocalInputToUtcIso(parsed.data.exactDateTime)
          : null;
        if (!converted) {
          return NextResponse.json(
            { error: "รูปแบบวันและเวลาไม่ถูกต้อง" },
            { status: 400 }
          );
        }
        const diff = Math.floor((Date.parse(converted) - nowMs) / 1000);
        if (diff <= 0 || diff > MAX_RESET_DURATION_SECONDS) {
          return NextResponse.json(
            { error: "เวลารีเซตต้องอยู่ในอนาคตไม่เกิน 365 วัน" },
            { status: 400 }
          );
        }
        nextResetAtIso = converted;
        updates.reset_duration_seconds = diff;
        updates.reset_at = nextResetAtIso;
      }
      nextResetCycleId = randomUUID();
      updates.reset_cycle_id = nextResetCycleId;
      cycleChanged = true;
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateErr } = await admin
        .from("tracked_accounts")
        .update(updates)
        .eq("id", id)
        .eq("user_id", auth.session.userId);

      if (updateErr) {
        return NextResponse.json(
          { error: "ไม่สามารถอัปเดตบัญชีได้" },
          { status: 500 }
        );
      }
    }

    // Update notification preferences if provided
    const prefUpdatesProvided =
      parsed.data.notificationsEnabled !== undefined ||
      parsed.data.notifyAtReset !== undefined;
    const intervalsProvided = parsed.data.reminderOffsetsSeconds !== undefined;

    let effectiveEnabled = true;
    let effectiveNotifyAtReset = true;
    let effectiveOffsets: number[] = [];

    const { data: currentPref } = await admin
      .from("notification_preferences")
      .select("notify_at_reset, enabled")
      .eq("account_id", id)
      .maybeSingle();

    effectiveEnabled =
      parsed.data.notificationsEnabled ?? currentPref?.enabled ?? true;
    effectiveNotifyAtReset =
      parsed.data.notifyAtReset ?? currentPref?.notify_at_reset ?? true;

    if (prefUpdatesProvided) {
      await admin.from("notification_preferences").upsert(
        {
          user_id: auth.session.userId,
          account_id: id,
          enabled: effectiveEnabled,
          notify_at_reset: effectiveNotifyAtReset,
        },
        { onConflict: "account_id" }
      );
    }

    if (intervalsProvided) {
      effectiveOffsets = sanitizeReminderOffsets(
        parsed.data.reminderOffsetsSeconds ?? []
      );
      await admin.from("reminder_intervals").delete().eq("account_id", id);
      if (effectiveOffsets.length > 0) {
        await admin.from("reminder_intervals").insert(
          effectiveOffsets.map((offsetSeconds) => ({
            account_id: id,
            offset_seconds: offsetSeconds,
            enabled: true,
          }))
        );
      }
    } else {
      const { data: existingIntervals } = await admin
        .from("reminder_intervals")
        .select("offset_seconds, enabled")
        .eq("account_id", id);
      effectiveOffsets = (existingIntervals ?? [])
        .filter((i) => i.enabled)
        .map((i) => Number(i.offset_seconds));
    }

    // Regenerate jobs whenever schedule or notification preferences change
    let skippedPastCount = 0;
    if (cycleChanged || prefUpdatesProvided || intervalsProvided) {
      // Cancel unsent jobs from previous cycle
      await admin
        .from("notification_jobs")
        .update({ status: "cancelled" })
        .eq("account_id", id)
        .in("status", ["pending", "failed"]);

      if (!cycleChanged) {
        nextResetCycleId = randomUUID();
        await admin
          .from("tracked_accounts")
          .update({ reset_cycle_id: nextResetCycleId })
          .eq("id", id)
          .eq("user_id", auth.session.userId);
      }

      const plan = buildNotificationJobsForCycle({
        userId: auth.session.userId,
        accountId: id,
        resetCycleId: nextResetCycleId,
        resetAtIso: nextResetAtIso,
        reminderOffsetsSeconds: effectiveOffsets,
        notifyAtReset: effectiveNotifyAtReset,
        enabled: effectiveEnabled,
        nowMs,
      });

      skippedPastCount = plan.skippedPastCount;
      if (plan.jobs.length > 0) {
        await admin.from("notification_jobs").insert(plan.jobs);
      }
    }

    return NextResponse.json({
      success: true,
      skippedPastCount,
    });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการอัปเดตบัญชี" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  // Verify ownership
  const { data: existing } = await admin
    .from("tracked_accounts")
    .select("id")
    .eq("id", id)
    .eq("user_id", auth.session.userId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "ไม่พบบัญชีนี้" }, { status: 404 });
  }

  // Cancel any pending/failed notification jobs first
  await admin
    .from("notification_jobs")
    .update({ status: "cancelled" })
    .eq("account_id", id)
    .in("status", ["pending", "failed"]);

  const { error: deleteErr } = await admin
    .from("tracked_accounts")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.session.userId);

  if (deleteErr) {
    return NextResponse.json(
      { error: "ไม่สามารถลบบัญชีได้" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
