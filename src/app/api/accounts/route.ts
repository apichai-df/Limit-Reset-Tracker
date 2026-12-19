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

const createAccountSchema = z.object({
  email: z.string().email("รูปแบบอีเมลไม่ถูกต้อง").max(255),
  label: z.string().max(100).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  mode: z.enum(["duration", "exact"]),
  days: z.number().int().min(0).max(365).optional(),
  hours: z.number().int().min(0).max(23).optional(),
  minutes: z.number().int().min(0).max(59).optional(),
  exactDateTime: z.string().optional(),
  notificationsEnabled: z.boolean().default(true),
  notifyAtReset: z.boolean().default(true),
  reminderOffsetsSeconds: z.array(z.number().int().positive()).max(20).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const params = request.nextUrl.searchParams;
  const search = params.get("search")?.trim() ?? "";
  const filter = params.get("filter") ?? "all";
  const sort = params.get("sort") ?? "nearest";
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(params.get("pageSize") ?? "12", 10) || 12)
  );
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();
  const soonIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  let query = admin
    .from("tracked_accounts")
    .select(
      "id, user_id, email, label, notes, reset_duration_seconds, reset_at, reset_cycle_id, created_at, updated_at",
      { count: "exact" }
    )
    .eq("user_id", auth.session.userId);

  if (search) {
    query = query.or(`email.ilike.%${search}%,label.ilike.%${search}%`);
  }

  if (filter === "active") {
    query = query.gt("reset_at", nowIso);
  } else if (filter === "soon") {
    query = query.gt("reset_at", nowIso).lte("reset_at", soonIso);
  } else if (filter === "completed") {
    query = query.lte("reset_at", nowIso);
  } else if (filter === "error") {
    const { data: failedRows } = await admin
      .from("notification_jobs")
      .select("account_id")
      .eq("user_id", auth.session.userId)
      .eq("status", "failed");

    const errorIds = Array.from(
      new Set((failedRows ?? []).map((r) => r.account_id))
    );
    if (errorIds.length === 0) {
      return NextResponse.json({
        accounts: [],
        total: 0,
        page,
        pageSize,
        serverTimeMs: Date.now(),
      });
    }
    query = query.in("id", errorIds);
  }

  switch (sort) {
    case "latest":
      query = query.order("reset_at", { ascending: false });
      break;
    case "email_asc":
      query = query.order("email", { ascending: true });
      break;
    case "email_desc":
      query = query.order("email", { ascending: false });
      break;
    case "recent":
      query = query.order("created_at", { ascending: false });
      break;
    default:
      query = query.order("reset_at", { ascending: true });
      break;
  }

  const { data: accounts, count, error } = await query.range(from, to);

  if (error) {
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายการบัญชีได้" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    accounts: accounts ?? [],
    total: count ?? 0,
    page,
    pageSize,
    serverTimeMs: Date.now(),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body: unknown = await request.json();
    const parsed = createAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลบัญชีไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const nowMs = Date.now();
    let resetDurationSeconds = 0;
    let resetAtIso = "";

    if (parsed.data.mode === "duration") {
      resetDurationSeconds = durationToSeconds(
        parsed.data.days ?? 0,
        parsed.data.hours ?? 0,
        parsed.data.minutes ?? 0
      );
      if (resetDurationSeconds <= 0) {
        return NextResponse.json(
          { error: "กรุณาระบุระยะเวลารีเซตมากกว่า 0 นาที" },
          { status: 400 }
        );
      }
      if (resetDurationSeconds > MAX_RESET_DURATION_SECONDS) {
        return NextResponse.json(
          { error: "ระยะเวลาสูงสุดที่รองรับคือ 365 วัน" },
          { status: 400 }
        );
      }
      resetAtIso = new Date(nowMs + resetDurationSeconds * 1000).toISOString();
    } else {
      if (!parsed.data.exactDateTime) {
        return NextResponse.json(
          { error: "กรุณาเลือกวันและเวลารีเซต" },
          { status: 400 }
        );
      }
      const converted = bangkokLocalInputToUtcIso(parsed.data.exactDateTime);
      if (!converted) {
        return NextResponse.json(
          { error: "รูปแบบวันและเวลาไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      const targetMs = Date.parse(converted);
      const diffSeconds = Math.floor((targetMs - nowMs) / 1000);
      if (diffSeconds <= 0) {
        return NextResponse.json(
          { error: "เวลารีเซตต้องอยู่ในอนาคต" },
          { status: 400 }
        );
      }
      if (diffSeconds > MAX_RESET_DURATION_SECONDS) {
        return NextResponse.json(
          { error: "กำหนดเวลารีเซตต้องไม่เกิน 365 วันจากปัจจุบัน" },
          { status: 400 }
        );
      }
      resetDurationSeconds = diffSeconds;
      resetAtIso = converted;
    }

    const admin = createSupabaseAdminClient();
    const resetCycleId = randomUUID();

    // Load admin default reminders if user didn't pass explicit offsets
    let offsets = parsed.data.reminderOffsetsSeconds;
    if (offsets === undefined) {
      const { data: setting } = await admin
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "default_reminders")
        .maybeSingle();
      const val = setting?.setting_value as
        | { offsets_seconds?: number[] }
        | undefined;
      offsets = val?.offsets_seconds ?? [86400, 21600, 3600];
    }

    const sanitizedOffsets = sanitizeReminderOffsets(offsets);

    const { data: account, error: insertError } = await admin
      .from("tracked_accounts")
      .insert({
        user_id: auth.session.userId,
        email: parsed.data.email.trim().toLowerCase(),
        label: parsed.data.label?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        reset_duration_seconds: resetDurationSeconds,
        reset_at: resetAtIso,
        reset_cycle_id: resetCycleId,
      })
      .select(
        "id, user_id, email, label, notes, reset_duration_seconds, reset_at, reset_cycle_id, created_at, updated_at"
      )
      .single();

    if (insertError || !account) {
      return NextResponse.json(
        { error: "ไม่สามารถบันทึกบัญชีได้" },
        { status: 500 }
      );
    }

    // Create notification preferences
    await admin.from("notification_preferences").insert({
      user_id: auth.session.userId,
      account_id: account.id,
      notify_at_reset: parsed.data.notifyAtReset,
      enabled: parsed.data.notificationsEnabled,
    });

    // Save reminder intervals
    if (sanitizedOffsets.length > 0) {
      await admin.from("reminder_intervals").insert(
        sanitizedOffsets.map((offsetSeconds) => ({
          account_id: account.id,
          offset_seconds: offsetSeconds,
          enabled: true,
        }))
      );
    }

    // Build and insert notification jobs (skipping past reminders)
    const { jobs, skippedPastCount } = buildNotificationJobsForCycle({
      userId: auth.session.userId,
      accountId: account.id,
      resetCycleId,
      resetAtIso,
      reminderOffsetsSeconds: sanitizedOffsets,
      notifyAtReset: parsed.data.notifyAtReset,
      enabled: parsed.data.notificationsEnabled,
      nowMs,
    });

    if (jobs.length > 0) {
      await admin.from("notification_jobs").insert(jobs);
    }

    return NextResponse.json(
      {
        account,
        scheduledJobsCount: jobs.length,
        skippedPastCount,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเพิ่มบัญชี" },
      { status: 500 }
    );
  }
}
