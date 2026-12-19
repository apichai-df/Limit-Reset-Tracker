#!/usr/bin/env node
/**
 * One-time initial Administrator bootstrap script.
 * Usage:
 *   node --env-file=.env.local scripts/bootstrap-admin.mjs <username> <password> [display_name]
 *
 * Security:
 * - Runs strictly as a local CLI script (never exposed as a public HTTP endpoint).
 * - Refuses to create a new admin if any active or inactive admin already exists.
 */

import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const USERNAME_REGEX = /^[a-z0-9_.-]{3,32}$/;

async function main() {
  const [, , rawUsername, password, displayName = "ผู้ดูแลระบบ"] = process.argv;

  if (!rawUsername || !password) {
    console.error(
      "วิธีใช้: node --env-file=.env.local scripts/bootstrap-admin.mjs <username> <password> [display_name]"
    );
    process.exit(1);
  }

  const username = rawUsername.trim().toLowerCase();
  if (!USERNAME_REGEX.test(username)) {
    console.error(
      "ข้อผิดพลาด: username ต้องยาว 3-32 ตัวอักษร และใช้ได้เฉพาะ a-z, 0-9, _, ., -"
    );
    process.exit(1);
  }

  if (password.length < 10) {
    console.error("ข้อผิดพลาด: รหัสผ่าน Admin เริ่มต้นควรมีอย่างน้อย 10 ตัวอักษร");
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "ข้อผิดพลาด: กรุณาตั้งค่า NEXT_PUBLIC_SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ใน .env.local"
    );
    process.exit(1);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Check if an admin already exists
  const { count, error: countError } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");

  if (countError) {
    console.error("ไม่สามารถตรวจสอบข้อมูลผู้ดูแลระบบได้:", countError.message);
    process.exit(1);
  }

  if ((count ?? 0) > 0) {
    console.error(
      "ยกเลิก: มีบัญชีผู้ดูแลระบบ (admin) อยู่ในระบบแล้ว สคริปต์นี้ใช้สร้าง Admin คนแรกเท่านั้น"
    );
    process.exit(1);
  }

  const internalEmail = `u.${randomUUID()}@internal.limitreset.local`;

  const { data: createdUser, error: createError } =
    await admin.auth.admin.createUser({
      email: internalEmail,
      password,
      email_confirm: true,
    });

  if (createError || !createdUser.user) {
    console.error(
      "สร้างผู้ใช้ใน Supabase Auth ไม่สำเร็จ:",
      createError?.message ?? "Unknown error"
    );
    process.exit(1);
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: createdUser.user.id,
    username,
    display_name: displayName,
    role: "admin",
    status: "active",
    must_change_password: false,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(createdUser.user.id);
    console.error("สร้างโปรไฟล์ Admin ไม่สำเร็จ:", profileError.message);
    process.exit(1);
  }

  console.log(`สร้างผู้ดูแลระบบ '${username}' สำเร็จแล้ว`);
}

main();
