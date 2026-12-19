"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { formatDurationThai } from "@/lib/utils/time";

interface DefaultRemindersFormProps {
  initialOffsetsSeconds: number[];
  initialNotifyAtReset: boolean;
}

export function DefaultRemindersForm({
  initialOffsetsSeconds,
  initialNotifyAtReset,
}: DefaultRemindersFormProps) {
  const [offsets, setOffsets] = useState<number[]>(initialOffsetsSeconds);
  const [notifyAtReset, setNotifyAtReset] = useState(initialNotifyAtReset);
  const [val, setVal] = useState(1);
  const [unit, setUnit] = useState<"minutes" | "hours" | "days">("hours");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function addOffset() {
    const mult = unit === "days" ? 86400 : unit === "hours" ? 3600 : 60;
    const sec = Math.floor(val) * mult;
    if (sec <= 0 || offsets.includes(sec)) return;
    setOffsets((prev) => [...prev, sec].sort((a, b) => b - a));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offsets_seconds: offsets,
          notify_at_reset: notifyAtReset,
        }),
      });
      if (!res.ok) {
        setError("บันทึกค่าเริ่มต้นไม่สำเร็จ");
        return;
      }
      setMessage(
        "บันทึกค่าเริ่มต้นการแจ้งเตือนเรียบร้อยแล้ว (มีผลเฉพาะบัญชีที่เพิ่มใหม่เท่านั้น)"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
    >
      <div>
        <h2 className="text-base font-bold">ค่าเริ่มต้นการแจ้งเตือนของระบบ</h2>
        <p className="text-xs text-neutral-500">
          บัญชีใหม่ที่ผู้ใช้สร้างจะได้รับค่าเริ่มต้นเหล่านี้ โดยไม่กระทบการตั้งค่าของบัญชีเดิมที่มีอยู่แล้ว
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={notifyAtReset}
          onChange={(e) => setNotifyAtReset(e.target.checked)}
        />
        <span>แจ้งเตือนเมื่อครบกำหนดรีเซต</span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={1}
          value={val}
          onChange={(e) => setVal(Number(e.target.value))}
          className="w-24 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
        />
        <select
          value={unit}
          onChange={(e) =>
            setUnit(e.target.value as "minutes" | "hours" | "days")
          }
          className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
        >
          <option value="minutes">นาทีก่อน</option>
          <option value="hours">ชั่วโมงก่อน</option>
          <option value="days">วันก่อน</option>
        </select>
        <button
          type="button"
          onClick={addOffset}
          className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>เพิ่มรอบแจ้งเตือน</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {offsets.map((sec) => (
          <span
            key={sec}
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
          >
            {formatDurationThai(sec)}ก่อน
            <button
              type="button"
              onClick={() => setOffsets((prev) => prev.filter((s) => s !== sec))}
              className="hover:text-red-500"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>บันทึกค่าเริ่มต้น</span>
      </button>
    </form>
  );
}
