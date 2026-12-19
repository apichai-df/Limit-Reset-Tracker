"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Edit3,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import {
  CountdownDisplay,
  SharedClockProvider,
} from "@/components/countdown/shared-clock";
import {
  formatBangkokDateTime,
  formatDurationThai,
  getCountdownParts,
} from "@/lib/utils/time";
import type { TrackedAccountRow } from "@/types/database";

interface AccountsBoardProps {
  initialAccounts: TrackedAccountRow[];
  initialTotal: number;
  serverTimeMs: number;
  telegramConnected: boolean;
  summary: {
    total: number;
    active: number;
    soon: number;
    completed: number;
  };
}

export function AccountsBoard({
  initialAccounts,
  initialTotal,
  serverTimeMs,
  telegramConnected,
  summary,
}: AccountsBoardProps) {
  const [accounts, setAccounts] = useState<TrackedAccountRow[]>(initialAccounts);
  const [total, setTotal] = useState(initialTotal);
  const [clockMs, setClockMs] = useState(serverTimeMs);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("nearest");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TrackedAccountRow | null>(
    null
  );

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  async function fetchAccounts(
    nextSearch = debouncedSearch,
    nextFilter = filter,
    nextSort = sort,
    nextPage = page
  ) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search: nextSearch,
        filter: nextFilter,
        sort: nextSort,
        page: String(nextPage),
        pageSize: "12",
      });
      const res = await fetch(`/api/accounts?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          accounts: TrackedAccountRow[];
          total: number;
          serverTimeMs: number;
        };
        setAccounts(data.accounts);
        setTotal(data.total);
        setClockMs(data.serverTimeMs);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({
      search: debouncedSearch,
      filter,
      sort,
      page: String(page),
      pageSize: "12",
    });

    fetch(`/api/accounts?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            accounts: TrackedAccountRow[];
            total: number;
            serverTimeMs: number;
          } | null
        ) => {
          if (cancelled || !data) return;
          setAccounts(data.accounts);
          setTotal(data.total);
          setClockMs(data.serverTimeMs);
        }
      )
      .catch(() => {
        // Ignore transient network errors during background filter refresh
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, filter, sort, page]);

  async function handleRestart(account: TrackedAccountRow) {
    if (busyId) return;
    setBusyId(account.id);
    try {
      const res = await fetch(`/api/accounts/${account.id}/restart`, {
        method: "POST",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          account: TrackedAccountRow;
          serverTimeMs: number;
        };
        setAccounts((prev) =>
          prev.map((a) => (a.id === account.id ? data.account : a))
        );
        setClockMs(data.serverTimeMs);
        setToast(`เริ่มนับถอยหลังใหม่สำหรับ ${account.email} เรียบร้อยแล้ว`);
        setTimeout(() => setToast(null), 4000);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/accounts/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToast(`ลบบัญชี ${deleteTarget.email} เรียบร้อยแล้ว`);
        setDeleteTarget(null);
        await fetchAccounts();
        setTimeout(() => setToast(null), 4000);
      }
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / 12)), [total]);

  return (
    <SharedClockProvider serverTimeMs={clockMs}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">ภาพรวม</h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              ติดตามเวลานับถอยหลังการรีเซตลิมิตบัญชีอีเมลของคุณ
            </p>
          </div>
          <Link
            href="/accounts/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>เพิ่มบัญชี</span>
          </Link>
        </div>

        {/* Telegram banner if not connected */}
        {!telegramConnected && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              <span>
                คุณยังไม่ได้เชื่อมต่อ Telegram จึงจะไม่ได้รับแจ้งเตือนอัตโนมัติ
              </span>
            </div>
            <Link
              href="/settings/telegram"
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              เชื่อมต่อ Telegram
            </Link>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">บัญชีทั้งหมด</div>
            <div className="mt-1 text-2xl font-bold">{summary.total}</div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">กำลังนับถอยหลัง</div>
            <div className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
              {summary.active}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">ใกล้ครบกำหนด (24 ชม.)</div>
            <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
              {summary.soon}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">รีเซตครบกำหนดแล้ว</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {summary.completed}
            </div>
          </div>
        </div>

        {/* Search / Filter / Sort Bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ค้นหาอีเมลหรือป้ายชื่อ..."
              className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
          >
            <option value="all">ทั้งหมด</option>
            <option value="active">กำลังนับถอยหลัง</option>
            <option value="soon">ใกล้ครบกำหนด</option>
            <option value="completed">ครบกำหนดแล้ว</option>
            <option value="error">แจ้งเตือนผิดพลาด</option>
          </select>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
          >
            <option value="nearest">ใกล้รีเซตที่สุด</option>
            <option value="latest">รีเซตช้าที่สุด</option>
            <option value="email_asc">อีเมล A-Z</option>
            <option value="email_desc">อีเมล Z-A</option>
            <option value="recent">เพิ่มล่าสุด</option>
          </select>
          <button
            type="button"
            onClick={() => fetchAccounts()}
            aria-label="รีเฟรช"
            className="rounded-lg border border-neutral-300 p-2 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {toast && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            {toast}
          </div>
        )}

        {/* Accounts Grid */}
        {accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center dark:border-neutral-700 dark:bg-neutral-900">
            <p className="text-sm text-neutral-500">
              ยังไม่มีบัญชีที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <Link
              href="/accounts/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มบัญชีแรกของคุณ</span>
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {accounts.map((acc) => {
              const parts = getCountdownParts(acc.reset_at, clockMs);
              return (
                <article
                  key={acc.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold">
                          {acc.email}
                        </h3>
                        {acc.label && (
                          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                            {acc.label}
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          parts.isComplete
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : parts.isSoon
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                              : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                        }`}
                      >
                        {parts.isComplete
                          ? "ครบกำหนดแล้ว"
                          : parts.isSoon
                            ? "ใกล้ครบกำหนด"
                            : "กำลังรอ"}
                      </span>
                    </div>

                    {acc.notes && (
                      <p className="line-clamp-2 text-xs text-neutral-500">
                        {acc.notes}
                      </p>
                    )}

                    <CountdownDisplay resetAtIso={acc.reset_at} />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                      <span>
                        กำหนดรีเซต: {formatBangkokDateTime(acc.reset_at)} น.
                      </span>
                      <span>
                        รอบเวลา: {formatDurationThai(acc.reset_duration_seconds)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                    <button
                      type="button"
                      disabled={busyId === acc.id}
                      onClick={() => handleRestart(acc)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>เริ่มนับใหม่</span>
                    </button>
                    <Link
                      href={`/accounts/${acc.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>แก้ไข / กำหนดเวลาใหม่</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(acc)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ลบ</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-neutral-700"
            >
              ก่อนหน้า
            </button>
            <span className="text-xs text-neutral-500">
              หน้า {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs disabled:opacity-40 dark:border-neutral-700"
            >
              ถัดไป
            </button>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl dark:border-neutral-800 dark:bg-neutral-900">
              <h3 className="text-base font-bold">ยืนยันการลบบัญชี</h3>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
                ต้องการลบบัญชี <strong>{deleteTarget.email}</strong> และยกเลิกการแจ้งเตือนในอนาคตทั้งหมดใช่หรือไม่?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium dark:border-neutral-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={busyId === deleteTarget.id}
                  onClick={handleConfirmDelete}
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  ยืนยันการลบ
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </SharedClockProvider>
  );
}
