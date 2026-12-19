"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell,
  Clock,
  LayoutDashboard,
  ListChecks,
  Menu,
  Settings,
  Shield,
  Users,
  X,
  FileText,
  Sliders,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { cn } from "@/lib/utils/cn";

interface AppShellProps {
  username: string;
  displayName: string;
  role: "admin" | "user";
  variant: "user" | "admin";
  children: ReactNode;
}

const USER_NAV = [
  { href: "/dashboard", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/accounts", label: "บัญชีของฉัน", icon: ListChecks },
  { href: "/notifications", label: "ประวัติการแจ้งเตือน", icon: Bell },
  { href: "/settings/telegram", label: "เชื่อมต่อ Telegram", icon: Settings },
  { href: "/settings/profile", label: "โปรไฟล์และรหัสผ่าน", icon: Users },
];

const ADMIN_NAV = [
  { href: "/admin", label: "ภาพรวมระบบ", icon: LayoutDashboard },
  { href: "/admin/users", label: "จัดการผู้ใช้", icon: Users },
  { href: "/admin/accounts", label: "บัญชีทั้งหมด", icon: ListChecks },
  { href: "/admin/notifications", label: "ติดตามการแจ้งเตือน", icon: Bell },
  { href: "/admin/audit-logs", label: "บันทึกการใช้งาน", icon: FileText },
  { href: "/admin/settings", label: "ตั้งค่าระบบ", icon: Sliders },
];

export function AppShell({
  username,
  displayName,
  role,
  variant,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = variant === "admin" ? ADMIN_NAV : USER_NAV;

  return (
    <div className="flex min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-neutral-200 px-5 dark:border-neutral-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Clock className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold">Limit Reset Tracker</div>
            <div className="text-[11px] text-neutral-500">
              {variant === "admin" ? "ส่วนผู้ดูแลระบบ" : "พื้นที่ผู้ใช้"}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active =
              item.href === "/dashboard" || item.href === "/admin"
                ? pathname === item.href
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-neutral-200 p-4 dark:border-neutral-800">
          {role === "admin" && (
            <Link
              href={variant === "admin" ? "/dashboard" : "/admin"}
              className="flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>
                {variant === "admin"
                  ? "สลับไปมุมมองผู้ใช้"
                  : "ไปหน้าผู้ดูแลระบบ"}
              </span>
            </Link>
          )}
          <div className="text-xs">
            <div className="font-semibold">{displayName || username}</div>
            <div className="text-neutral-500">@{username}</div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex h-14 items-center justify-between border-b border-neutral-200 bg-white px-4 dark:border-neutral-800 dark:bg-neutral-900 lg:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Clock className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold">Limit Reset Tracker</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="เปิดเมนู"
            className="rounded-lg border border-neutral-300 p-1.5 dark:border-neutral-700"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-b border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900 lg:hidden">
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
              {role === "admin" && (
                <Link
                  href={variant === "admin" ? "/dashboard" : "/admin"}
                  onClick={() => setMobileOpen(false)}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400"
                >
                  {variant === "admin" ? "มุมมองผู้ใช้" : "หน้าผู้ดูแลระบบ"}
                </Link>
              )}
              <LogoutButton />
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
