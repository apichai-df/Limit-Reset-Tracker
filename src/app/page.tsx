import Link from "next/link";
import { Clock, Bell, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Limit Reset Tracker
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              ระบบติดตามเวลานับถอยหลังการรีเซตลิมิตบัญชี
            </p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          จัดการและติดตามกำหนดเวลารีเซตลิมิตของบัญชีอีเมลหลายบัญชีแบบเรียลไทม์
          พร้อมระบบแจ้งเตือนผ่าน Telegram อัตโนมัติแม้ปิดเบราว์เซอร์
        </p>

        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="mb-2 flex items-center gap-2 font-medium text-indigo-600 dark:text-indigo-400">
              <Bell className="h-4 w-4" />
              <span>แจ้งเตือนผ่าน Telegram</span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              ตั้งค่าเวลาแจ้งเตือนล่วงหน้าได้เอง และรับแจ้งเตือนเมื่อครบกำหนดรีเซต
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
            <div className="mb-2 flex items-center gap-2 font-medium text-indigo-600 dark:text-indigo-400">
              <ShieldCheck className="h-4 w-4" />
              <span>ระบบผู้ใช้แบบปิด</span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              รองรับหลายผู้ใช้โดยผู้ดูแลระบบเป็นผู้สร้างบัญชีและกำหนดสิทธิ์เท่านั้น
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            เข้าสู่ระบบ
          </Link>
          <span className="text-xs text-neutral-400">
            Phase 1: โครงสร้างโปรเจกต์พร้อมใช้งาน
          </span>
        </div>
      </div>
    </main>
  );
}
