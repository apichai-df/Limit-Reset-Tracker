import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Limit Reset Tracker | ระบบติดตามเวลาการรีเซตลิมิตบัญชี",
  description:
    "ระบบติดตามเวลานับถอยหลังการรีเซตลิมิตบัญชีอีเมลหลายบัญชี พร้อมแจ้งเตือนผ่าน Telegram แบบอัตโนมัติ",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-neutral-50 font-sans text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
        {children}
      </body>
    </html>
  );
}
