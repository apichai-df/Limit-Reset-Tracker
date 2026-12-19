"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { formatDurationThai } from "@/lib/utils/time";

const PRESET_OFFSETS = [
  { seconds: 86400, label: "1 วันก่อนถึงกำหนด" },
  { seconds: 21600, label: "6 ชั่วโมงก่อนถึงกำหนด" },
  { seconds: 3600, label: "1 ชั่วโมงก่อนถึงกำหนด" },
];

interface AccountFormProps {
  mode: "create" | "edit";
  accountId?: string;
  initialData?: {
    email: string;
    label: string;
    notes: string;
    days: number;
    hours: number;
    minutes: number;
    notificationsEnabled: boolean;
    notifyAtReset: boolean;
    reminderOffsetsSeconds: number[];
  };
}

export function AccountForm({
  mode,
  accountId,
  initialData,
}: AccountFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState(initialData?.email ?? "");
  const [label, setLabel] = useState(initialData?.label ?? "");
  const [notes, setNotes] = useState(initialData?.notes ?? "");
  const [updateSchedule, setUpdateSchedule] = useState(mode === "create");
  const [scheduleMode, setScheduleMode] = useState<"duration" | "exact">(
    "duration"
  );
  const [days, setDays] = useState(initialData?.days ?? 7);
  const [hours, setHours] = useState(initialData?.hours ?? 0);
  const [minutes, setMinutes] = useState(initialData?.minutes ?? 0);
  const [exactDateTime, setExactDateTime] = useState("");
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    initialData?.notificationsEnabled ?? true
  );
  const [notifyAtReset, setNotifyAtReset] = useState(
    initialData?.notifyAtReset ?? true
  );
  const [offsets, setOffsets] = useState<number[]>(
    initialData?.reminderOffsetsSeconds ?? [86400, 21600, 3600]
  );

  // Custom reminder input
  const [customValue, setCustomValue] = useState(30);
  const [customUnit, setCustomUnit] = useState<"minutes" | "hours" | "days">(
    "minutes"
  );

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function togglePresetOffset(seconds: number) {
    setOffsets((prev) =>
      prev.includes(seconds)
        ? prev.filter((s) => s !== seconds)
        : [...prev, seconds].sort((a, b) => b - a)
    );
  }

  function addCustomOffset() {
    const val = Math.floor(customValue);
    if (!Number.isFinite(val) || val <= 0) {
      setError("กรุณาระบุเวลาแจ้งเตือนเพิ่มเติมมากกว่า 0");
      return;
    }
    const mult =
      customUnit === "days" ? 86400 : customUnit === "hours" ? 3600 : 60;
    const totalSeconds = val * mult;
    if (totalSeconds > 365 * 86400) {
      setError("เวลาแจ้งเตือนเพิ่มเติมต้องไม่เกิน 365 วัน");
      return;
    }
    if (offsets.includes(totalSeconds)) {
      setError("มีเวลาแจ้งเตือนนี้อยู่แล้ว");
      return;
    }
    setError(null);
    setOffsets((prev) => [...prev, totalSeconds].sort((a, b) => b - a));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      const payload =
        mode === "create"
          ? {
              email,
              label,
              notes,
              mode: scheduleMode,
              days,
              hours,
              minutes,
              exactDateTime: scheduleMode === "exact" ? exactDateTime : undefined,
              notificationsEnabled,
              notifyAtReset,
              reminderOffsetsSeconds: offsets,
            }
          : {
              email,
              label,
              notes,
              updateSchedule,
              mode: updateSchedule ? scheduleMode : undefined,
              days: updateSchedule ? days : undefined,
              hours: updateSchedule ? hours : undefined,
              minutes: updateSchedule ? minutes : undefined,
              exactDateTime:
                updateSchedule && scheduleMode === "exact"
                  ? exactDateTime
                  : undefined,
              notificationsEnabled,
              notifyAtReset,
              reminderOffsetsSeconds: offsets,
            };

      const url =
        mode === "create" ? "/api/accounts" : `/api/accounts/${accountId}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        error?: string;
        skippedPastCount?: number;
      };

      if (!response.ok) {
        setError(data.error ?? "ไม่สามารถบันทึกข้อมูลบัญชีได้");
        setSubmitting(false);
        return;
      }

      if ((data.skippedPastCount ?? 0) > 0) {
        setInfo(
          `บันทึกสำเร็จ (ข้ามการแจ้งเตือนที่เลยเวลาแล้วจำนวน ${data.skippedPastCount} รายการเพื่อป้องกันการแจ้งเตือนซ้ำ)`
        );
      }

      if (mode === "create") {
        setEmail("");
        setLabel("");
        setNotes("");
        setDays(initialData?.days ?? 7);
        setHours(initialData?.hours ?? 0);
        setMinutes(initialData?.minutes ?? 0);
        setExactDateTime("");
        setNotificationsEnabled(initialData?.notificationsEnabled ?? true);
        setNotifyAtReset(initialData?.notifyAtReset ?? true);
        setOffsets(initialData?.reminderOffsetsSeconds ?? [86400, 21600, 3600]);
      }

      setSubmitting(false);
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      autoComplete="off"
      className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
            อีเมลที่ต้องการติดตาม *
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="test@mail.com"
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-neutral-700 dark:bg-neutral-950"
          />
        </div>
        <div>
          <label htmlFor="label" className="mb-1.5 block text-sm font-medium">
            ป้ายชื่อ (ไม่บังคับ)
          </label>
          <input
            id="label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="เช่น บัญชีหลัก / งานลูกค้า"
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-neutral-700 dark:bg-neutral-950"
          />
        </div>
      </div>

      <div>
        <label htmlFor="notes" className="mb-1.5 block text-sm font-medium">
          หมายเหตุ (ไม่บังคับ)
        </label>
        <textarea
          id="notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="บันทึกรายละเอียดเพิ่มเติม เช่น แพ็กเกจหรือบริการที่ใช้งาน"
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-neutral-700 dark:bg-neutral-950"
        />
      </div>

      {/* Scheduling Section */}
      <div className="space-y-4 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">กำหนดเวลารีเซต</h2>
          {mode === "edit" && (
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={updateSchedule}
                onChange={(e) => setUpdateSchedule(e.target.checked)}
              />
              <span>ต้องการเปลี่ยนเวลารีเซตใหม่</span>
            </label>
          )}
        </div>

        {updateSchedule && (
          <>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setScheduleMode("duration")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  scheduleMode === "duration"
                    ? "bg-indigo-600 text-white"
                    : "border border-neutral-300 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
                }`}
              >
                ระบุเป็นระยะเวลา
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode("exact")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  scheduleMode === "exact"
                    ? "bg-indigo-600 text-white"
                    : "border border-neutral-300 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
                }`}
              >
                ระบุวันและเวลา (เวลาไทย)
              </button>
            </div>

            {scheduleMode === "duration" ? (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="days" className="mb-1 block text-xs">
                    วัน
                  </label>
                  <input
                    id="days"
                    type="number"
                    min={0}
                    max={365}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label htmlFor="hours" className="mb-1 block text-xs">
                    ชั่วโมง
                  </label>
                  <input
                    id="hours"
                    type="number"
                    min={0}
                    max={23}
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value))}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label htmlFor="minutes" className="mb-1 block text-xs">
                    นาที
                  </label>
                  <input
                    id="minutes"
                    type="number"
                    min={0}
                    max={59}
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="exactDateTime" className="mb-1 block text-xs">
                  เลือกวันและเวลา (โซนเวลา Asia/Bangkok)
                </label>
                <input
                  id="exactDateTime"
                  type="datetime-local"
                  required
                  value={exactDateTime}
                  onChange={(e) => setExactDateTime(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="space-y-4 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">ตั้งค่าการแจ้งเตือน</h2>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
            />
            <span>เปิดแจ้งเตือนบัญชีนี้</span>
          </label>
        </div>

        {notificationsEnabled && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              {PRESET_OFFSETS.map((preset) => (
                <label
                  key={preset.seconds}
                  className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs dark:border-neutral-700"
                >
                  <input
                    type="checkbox"
                    checked={offsets.includes(preset.seconds)}
                    onChange={() => togglePresetOffset(preset.seconds)}
                  />
                  <span>{preset.label}</span>
                </label>
              ))}
              <label className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs dark:border-neutral-700">
                <input
                  type="checkbox"
                  checked={notifyAtReset}
                  onChange={(e) => setNotifyAtReset(e.target.checked)}
                />
                <span>แจ้งเตือนเมื่อครบกำหนด</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-neutral-500">
                เพิ่มการแจ้งเตือนกำหนดเอง:
              </span>
              <input
                type="number"
                min={1}
                value={customValue}
                onChange={(e) => setCustomValue(Number(e.target.value))}
                className="w-20 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-950"
              />
              <select
                value={customUnit}
                onChange={(e) =>
                  setCustomUnit(
                    e.target.value as "minutes" | "hours" | "days"
                  )
                }
                className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-950"
              >
                <option value="minutes">นาทีก่อน</option>
                <option value="hours">ชั่วโมงก่อน</option>
                <option value="days">วันก่อน</option>
              </select>
              <button
                type="button"
                onClick={addCustomOffset}
                className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>เพิ่ม</span>
              </button>
            </div>

            {offsets.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {offsets.map((sec) => (
                  <span
                    key={sec}
                    className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                  >
                    {formatDurationThai(sec)}ก่อน
                    <button
                      type="button"
                      aria-label="ลบเวลาแจ้งเตือน"
                      onClick={() =>
                        setOffsets((prev) => prev.filter((s) => s !== sec))
                      }
                      className="text-indigo-500 hover:text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <p className="text-[11px] text-neutral-500">
              หมายเหตุ: หากเวลาแจ้งเตือนล่วงหน้าใดเลยเวลาปัจจุบันไปแล้ว ระบบจะข้ามรายการนั้นอัตโนมัติเพื่อไม่ให้ส่งข้อความย้อนหลังซ้ำซ้อน
            </p>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {info && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {info}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{mode === "create" ? "เพิ่มบัญชี" : "บันทึกการแก้ไข"}</span>
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          ยกเลิก
        </button>
      </div>
    </form>
  );
}
