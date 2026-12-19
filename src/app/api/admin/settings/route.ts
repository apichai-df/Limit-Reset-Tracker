import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sanitizeReminderOffsets } from "@/lib/notifications/scheduler";
import { recordAdminAuditLog } from "@/lib/admin/audit";

const settingsSchema = z.object({
  offsets_seconds: z.array(z.number().int().positive()).max(20),
  notify_at_reset: z.boolean(),
});

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("system_settings")
    .select("setting_value")
    .eq("setting_key", "default_reminders")
    .maybeSingle();

  return NextResponse.json({
    defaultReminders: data?.setting_value ?? {
      offsets_seconds: [86400, 21600, 3600],
      notify_at_reset: true,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body: unknown = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ค่าตั้งต้นการแจ้งเตือนไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const sanitized = {
      offsets_seconds: sanitizeReminderOffsets(parsed.data.offsets_seconds),
      notify_at_reset: parsed.data.notify_at_reset,
    };

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("system_settings").upsert(
      {
        setting_key: "default_reminders",
        setting_value: sanitized,
      },
      { onConflict: "setting_key" }
    );

    if (error) {
      return NextResponse.json(
        { error: "ไม่สามารถบันทึกการตั้งค่าได้" },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminUserId: auth.session.userId,
      action: "settings.update_default_reminders",
      details: sanitized,
    });

    return NextResponse.json({ defaultReminders: sanitized });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการบันทึกการตั้งค่า" },
      { status: 500 }
    );
  }
}
