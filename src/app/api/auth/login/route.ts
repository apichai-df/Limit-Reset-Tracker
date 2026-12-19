import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isValidUsername, normalizeUsername } from "@/lib/auth/username";
import { checkRateLimit, resetRateLimit } from "@/lib/security/rate-limit";

const loginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

const GENERIC_LOGIN_ERROR =
  "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับการใช้งาน";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 400 });
    }

    const username = normalizeUsername(parsed.data.username);
    const clientIp = getClientIp(request);

    // Rate-limit by IP and by IP+username
    const ipLimit = checkRateLimit(`login:ip:${clientIp}`, 30, 15 * 60 * 1000);
    const userLimit = checkRateLimit(
      `login:user:${clientIp}:${username}`,
      10,
      15 * 60 * 1000
    );

    if (!ipLimit.allowed || !userLimit.allowed) {
      const retryAfter = Math.max(
        ipLimit.retryAfterSeconds,
        userLimit.retryAfterSeconds
      );
      return NextResponse.json(
        {
          error: "มีการพยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter) },
        }
      );
    }

    if (!isValidUsername(username)) {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, role, status, must_change_password")
      .eq("username", username)
      .single();

    if (profileError || !profile || profile.status !== "active") {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    const { data: authUserData, error: authUserError } =
      await admin.auth.admin.getUserById(profile.id);

    if (authUserError || !authUserData.user?.email) {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    const supabase = await createSupabaseServerClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: authUserData.user.email,
      password: parsed.data.password,
    });

    if (signInError) {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    resetRateLimit(`login:user:${clientIp}:${username}`);

    await admin
      .from("profiles")
      .update({ last_login_at: new Date().toISOString() })
      .eq("id", profile.id);

    return NextResponse.json({
      success: true,
      mustChangePassword: profile.must_change_password,
      role: profile.role,
    });
  } catch {
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
