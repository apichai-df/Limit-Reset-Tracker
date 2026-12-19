"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Send,
  Unlink,
  Link2,
} from "lucide-react";
import { formatBangkokDateTime } from "@/lib/utils/time";

interface TelegramSettingsClientProps {
  botUsername: string;
  connection: {
    verified: boolean;
    enabled: boolean;
    telegram_username: string | null;
    connected_at: string | null;
  } | null;
}

export function TelegramSettingsClient({
  botUsername,
  connection,
}: TelegramSettingsClientProps) {
  const router = useRouter();
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleConnect() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/telegram/connect", { method: "POST" });
      const data = (await res.json()) as {
        deepLink?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.deepLink) {
        setError(data.error ?? "ไม่สามารถสร้างลิงก์เชื่อมต่อได้");
        return;
      }
      setDeepLink(data.deepLink);
      setExpiresAt(data.expiresAt ?? null);
      setMessage(
        "สร้างลิงก์เชื่อมต่อเรียบร้อยแล้ว กดเปิด Telegram ด้านล่างแล้วกด Start ภายใน 10 นาที"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/telegram/disconnect", { method: "POST" });
      if (!res.ok) {
        setError("ไม่สามารถยกเลิกการเชื่อมต่อได้");
        return;
      }
      setDeepLink(null);
      setMessage("ยกเลิกการเชื่อมต่อ Telegram เรียบร้อยแล้ว");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(nextEnabled: boolean) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/telegram/toggle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (!res.ok) {
        setError("ไม่สามารถเปลี่ยนสถานะการแจ้งเตือนได้");
        return;
      }
      setMessage(
        nextEnabled ? "เปิดการแจ้งเตือน Telegram แล้ว" : "ปิดการแจ้งเตือน Telegram ชั่วคราวแล้ว"
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/telegram/test", { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "ส่งข้อความทดสอบไม่สำเร็จ");
        return;
      }
      setMessage("ส่งข้อความทดสอบไปยัง Telegram ของคุณเรียบร้อยแล้ว!");
    } finally {
      setBusy(false);
    }
  }

  const [copied, setCopied] = useState(false);

  async function handleCopyLink() {
    if (!deepLink) return;
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("ไม่สามารถคัดลอกลิงก์ได้ กรุณาคัดลอกด้วยตนเอง");
    }
  }

  const telegramWebUrl = deepLink
    ? (() => {
        try {
          const parsed = new URL(deepLink);
          const startParam = parsed.searchParams.get("start") ?? "";
          const cleanBot = botUsername.replace(/^@/, "").trim();
          return `https://web.telegram.org/k/#?tgaddr=${encodeURIComponent(`tg://resolve?domain=${cleanBot}&start=${startParam}`)}`;
        } catch {
          return null;
        }
      })()
    : null;

  const isConnected = Boolean(connection?.verified);

  return (
    <div className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
        <div>
          <h2 className="text-base font-bold">
            บอทแจ้งเตือนส่วนกลาง: @{botUsername || "ยังไม่ได้ตั้งค่า"}
          </h2>
          <p className="text-xs text-neutral-500">
            เชื่อมต่อครั้งเดียวเพื่อรับแจ้งเตือนสำหรับบัญชีของคุณโดยเฉพาะ (ไม่ต้องกรอก Chat ID เอง)
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            isConnected
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
              : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
          }`}
        >
          {isConnected && <CheckCircle2 className="h-3.5 w-3.5" />}
          <span>{isConnected ? "เชื่อมต่อแล้ว" : "ยังไม่เชื่อมต่อ"}</span>
        </span>
      </div>

      {isConnected && connection ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-neutral-50 p-4 text-sm dark:bg-neutral-950">
            <div className="flex justify-between py-1">
              <span className="text-neutral-500">ชื่อผู้ใช้ Telegram:</span>
              <span className="font-medium">
                {connection.telegram_username
                  ? `@${connection.telegram_username}`
                  : "ยืนยันแล้ว"}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-neutral-500">เชื่อมต่อเมื่อ:</span>
              <span>{formatBangkokDateTime(connection.connected_at)} น.</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-neutral-500">สถานะการแจ้งเตือน:</span>
              <span className="font-medium">
                {connection.enabled ? "เปิดใช้งาน" : "ปิดชั่วคราว"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleTest}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>ส่งข้อความทดสอบ</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleToggle(!connection.enabled)}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              {connection.enabled ? "ปิดการแจ้งเตือนชั่วคราว" : "เปิดการแจ้งเตือน"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDisconnect}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
            >
              <Unlink className="h-4 w-4" />
              <span>ยกเลิกการเชื่อมต่อ</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <ol className="list-inside list-decimal space-y-1.5 text-sm text-neutral-600 dark:text-neutral-300">
            <li>กดปุ่ม &ldquo;เชื่อมต่อ Telegram&rdquo; ด้านล่างเพื่อสร้างลิงก์ยืนยันตัวตน</li>
            <li>เปิดแอป Telegram ผ่านลิงก์ที่ได้รับ</li>
            <li>กดปุ่ม <strong>Start</strong> ในแชทของบอทเพื่อยืนยันการเชื่อมต่อ</li>
          </ol>

          <button
            type="button"
            disabled={busy}
            onClick={handleConnect}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}
            <span>เชื่อมต่อ Telegram</span>
          </button>

          {deepLink && (
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
              <p className="text-sm font-medium text-indigo-900 dark:text-indigo-200">
                ลิงก์เชื่อมต่อพร้อมใช้งานแล้ว (หมดอายุเวลา{" "}
                {formatBangkokDateTime(expiresAt)} น.)
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>เปิดใน Telegram</span>
                </a>
                {telegramWebUrl && (
                  <a
                    href={telegramWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-indigo-300 bg-white px-4 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-neutral-900 dark:text-indigo-300 dark:hover:bg-indigo-950"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>เปิดผ่าน Telegram Web</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copied ? "คัดลอกแล้ว!" : "คัดลอกลิงก์"}</span>
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-indigo-800/80 dark:text-indigo-300/80">
                หากกด &ldquo;เปิดใน Telegram&rdquo; บนคอมพิวเตอร์แล้วไม่มีอะไรเกิดขึ้น
                (หรือขึ้น error <code>Failed to launch &apos;tg:&apos;</code> ใน Console)
                แปลว่าเครื่องยังไม่ได้ติดตั้งแอป Telegram Desktop ครับ —
                ให้กดปุ่ม <strong>เปิดผ่าน Telegram Web</strong> หรือกด{" "}
                <strong>คัดลอกลิงก์</strong> ไปเปิดบนมือถือที่มีแอป Telegram แล้วกด{" "}
                <strong>Start</strong> ได้เลย
              </p>
            </div>
          )}
        </div>
      )}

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
    </div>
  );
}
