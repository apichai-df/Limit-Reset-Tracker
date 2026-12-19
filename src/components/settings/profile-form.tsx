"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";

interface ProfileFormProps {
  username: string;
  initialDisplayName: string;
  role: "admin" | "user";
}

export function ProfileForm({
  username,
  initialDisplayName,
  role,
}: ProfileFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "บันทึกข้อมูลไม่สำเร็จ");
        return;
      }
      setMessage("บันทึกชื่อที่แสดงเรียบร้อยแล้ว");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs text-neutral-500">
            ชื่อผู้ใช้ (Username)
          </label>
          <input
            type="text"
            disabled
            value={username}
            className="w-full rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-neutral-500">สิทธิ์ผู้ใช้</label>
          <div className="text-sm font-medium">
            {role === "admin" ? "ผู้ดูแลระบบ (Admin)" : "ผู้ใช้ทั่วไป (User)"}
          </div>
        </div>

        <div>
          <label htmlFor="displayName" className="mb-1 block text-sm font-medium">
            ชื่อที่แสดง
          </label>
          <input
            id="displayName"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
          />
        </div>

        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>บันทึกโปรไฟล์</span>
        </button>
      </form>

      <div className="border-t border-neutral-200 pt-5 dark:border-neutral-800">
        <Link
          href="/change-password"
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          <KeyRound className="h-4 w-4" />
          <span>เปลี่ยนรหัสผ่าน</span>
        </Link>
      </div>
    </div>
  );
}
