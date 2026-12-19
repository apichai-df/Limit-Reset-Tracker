"use client";

import {
  createContext,
  memo,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getCountdownParts, pad2 } from "@/lib/utils/time";

const SharedClockContext = createContext<number>(0);

interface SharedClockProviderProps {
  serverTimeMs: number;
  children: ReactNode;
}

/**
 * Single shared 1-second countdown clock for all visible timers.
 * Pauses visual updates when the tab is hidden and resyncs immediately on focus.
 */
export function SharedClockProvider({
  serverTimeMs,
  children,
}: SharedClockProviderProps) {
  const [nowMs, setNowMs] = useState<number>(serverTimeMs);

  useEffect(() => {
    const offsetMs = serverTimeMs - Date.now();
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const tick = () => {
      setNowMs(Date.now() + offsetMs);
    };

    const start = () => {
      if (intervalId === null) {
        tick();
        intervalId = setInterval(tick, 1000);
      }
    };

    const stop = () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    if (!document.hidden) {
      start();
    }

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [serverTimeMs]);

  return (
    <SharedClockContext.Provider value={nowMs}>
      {children}
    </SharedClockContext.Provider>
  );
}

export function useSharedNowMs(): number {
  return useContext(SharedClockContext);
}

interface CountdownDisplayProps {
  resetAtIso: string;
  compact?: boolean;
}

export const CountdownDisplay = memo(function CountdownDisplay({
  resetAtIso,
  compact = false,
}: CountdownDisplayProps) {
  const nowMs = useSharedNowMs();
  const parts = getCountdownParts(resetAtIso, nowMs);

  if (parts.isComplete) {
    return (
      <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
        <span>รีเซตครบกำหนดแล้ว</span>
      </div>
    );
  }

  if (compact) {
    return (
      <span className="font-mono text-sm font-semibold tabular-nums">
        {pad2(parts.days)} วัน {pad2(parts.hours)}:{pad2(parts.minutes)}:
        {pad2(parts.seconds)}
      </span>
    );
  }

  const units = [
    { value: pad2(parts.days), label: "วัน" },
    { value: pad2(parts.hours), label: "ชั่วโมง" },
    { value: pad2(parts.minutes), label: "นาที" },
    { value: pad2(parts.seconds), label: "วินาที" },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {units.map((unit) => (
        <div
          key={unit.label}
          className={`rounded-lg border px-2 py-2 ${
            parts.isSoon
              ? "border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30"
              : "border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
          }`}
        >
          <div className="font-mono text-lg font-bold tabular-nums leading-none">
            {unit.value}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            {unit.label}
          </div>
        </div>
      ))}
    </div>
  );
});
