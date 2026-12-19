import { NextResponse } from "next/server";
import {
  getCurrentSessionUser,
  type AuthenticatedSession,
} from "@/lib/auth/session";

export type ApiAuthResult =
  | { session: AuthenticatedSession; errorResponse: null }
  | { session: null; errorResponse: NextResponse };

/**
 * Enforce an active authenticated user inside API Route Handlers.
 */
export async function requireApiUser(): Promise<ApiAuthResult> {
  const session = await getCurrentSessionUser();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนดำเนินการ" },
        { status: 401 }
      ),
    };
  }
  return { session, errorResponse: null };
}

/**
 * Enforce an active administrator inside Admin API Route Handlers.
 */
export async function requireApiAdmin(): Promise<ApiAuthResult> {
  const auth = await requireApiUser();
  if (auth.errorResponse) {
    return auth;
  }
  if (auth.session.profile.role !== "admin") {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "คุณไม่มีสิทธิ์เข้าถึงส่วนของผู้ดูแลระบบ" },
        { status: 403 }
      ),
    };
  }
  return auth;
}
