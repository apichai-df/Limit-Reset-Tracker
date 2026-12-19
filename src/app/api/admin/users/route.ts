import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  generateInternalAuthEmail,
  isValidUsername,
  normalizeUsername,
} from "@/lib/auth/username";
import { recordAdminAuditLog } from "@/lib/admin/audit";

const createUserSchema = z.object({
  username: z.string().min(3).max(32),
  displayName: z.string().min(1).max(80),
  password: z.string().min(8).max(128),
  role: z.enum(["admin", "user"]).default("user"),
  status: z.enum(["active", "disabled"]).default("active"),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const admin = createSupabaseAdminClient();
  const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";

  let query = admin
    .from("profiles")
    .select(
      "id, username, display_name, role, status, must_change_password, last_login_at, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (search) {
    query = query.or(
      `username.ilike.%${search}%,display_name.ilike.%${search}%`
    );
  }

  const [{ data: profiles, error: profilesError }, { data: connections }] =
    await Promise.all([
      query,
      admin
        .from("telegram_connections")
        .select("user_id, verified, enabled, connected_at"),
    ]);

  if (profilesError) {
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายชื่อผู้ใช้ได้" },
      { status: 500 }
    );
  }

  const connectionMap = new Map(
    (connections ?? []).map((c) => [c.user_id, c])
  );

  const users = (profiles ?? []).map((p) => {
    const conn = connectionMap.get(p.id);
    return {
      ...p,
      telegram_connected: Boolean(conn?.verified),
      telegram_enabled: Boolean(conn?.enabled),
    };
  });

  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body: unknown = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ข้อมูลผู้ใช้ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const username = normalizeUsername(parsed.data.username);
    if (!isValidUsername(username)) {
      return NextResponse.json(
        {
          error:
            "ชื่อผู้ใช้ต้องยาว 3-32 ตัวอักษร และใช้ได้เฉพาะ a-z, 0-9, _, ., -",
        },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();

    // Check username uniqueness
    const { data: existing } = await admin
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว" },
        { status: 409 }
      );
    }

    const internalEmail = generateInternalAuthEmail();
    const { data: createdAuth, error: createAuthError } =
      await admin.auth.admin.createUser({
        email: internalEmail,
        password: parsed.data.password,
        email_confirm: true,
        ban_duration: parsed.data.status === "disabled" ? "876000h" : "none",
      });

    if (createAuthError || !createdAuth.user) {
      return NextResponse.json(
        { error: "ไม่สามารถสร้างบัญชีผู้ใช้ได้" },
        { status: 500 }
      );
    }

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .insert({
        id: createdAuth.user.id,
        username,
        display_name: parsed.data.displayName.trim(),
        role: parsed.data.role,
        status: parsed.data.status,
        must_change_password: true,
      })
      .select(
        "id, username, display_name, role, status, must_change_password, last_login_at, created_at, updated_at"
      )
      .single();

    if (profileError) {
      await admin.auth.admin.deleteUser(createdAuth.user.id);
      return NextResponse.json(
        { error: "ไม่สามารถบันทึกข้อมูลโปรไฟล์ได้" },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminUserId: auth.session.userId,
      action: "user.create",
      targetUserId: profile.id,
      details: {
        username: profile.username,
        role: profile.role,
        status: profile.status,
      },
    });

    return NextResponse.json({ user: profile }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการสร้างผู้ใช้" },
      { status: 500 }
    );
  }
}
