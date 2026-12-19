import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "ไม่สามารถออกจากระบบได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
