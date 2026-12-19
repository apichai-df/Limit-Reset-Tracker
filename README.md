# Limit Reset Tracker

ระบบเว็บแอปพลิเคชันติดตามเวลานับถอยหลังการรีเซตลิมิตบัญชีอีเมลหลายบัญชี รองรับหลายผู้ใช้ (ระบบปิด: เฉพาะ Admin สร้างผู้ใช้ได้) พร้อมแจ้งเตือนผ่าน **Telegram Bot ส่วนกลางตัวเดียว** แม้ปิดเบราว์เซอร์

## เทคโนโลยีหลัก
- **Frontend**: Next.js 16 (App Router), React 19, TypeScript (Strict), Tailwind CSS v4, Lucide React
- **Backend**: Next.js Route Handlers, Server Components
- **Database & Auth**: Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS)
- **Notifications**: Telegram Bot API + Webhook + Scheduled Cron (`/api/cron/process-notifications`)
- **Deployment**: GitHub + Supabase + Vercel

## เริ่มต้นใช้งานอย่างรวดเร็ว
1. ติดตั้ง dependencies:
   ```bash
   npm install
   ```
   *(บน Windows PowerShell ที่ปิด script policy ให้ใช้ `npm.cmd install`)*
2. คัดลอก `.env.example` เป็น `.env.local` และกรอกค่าจริง
3. รัน SQL migrations ในโฟลเดอร์ `supabase/migrations/` เรียงตามลำดับไฟล์บน Supabase SQL Editor
4. สร้างผู้ดูแลระบบคนแรก:
   ```bash
   node --env-file=.env.local scripts/bootstrap-admin.mjs admin "รหัสผ่านอย่างน้อย10ตัว" "ผู้ดูแลระบบ"
   ```
5. รันเซิร์ฟเวอร์พัฒนา:
   ```bash
   npm run dev
   ```

## เอกสารคู่มือภาษาไทย (ครบทุกขั้นตอน)
- [คู่มือการติดตั้ง (INSTALLATION.md)](docs/INSTALLATION.md)
- [การตั้งค่า Supabase (SUPABASE_SETUP.md)](docs/SUPABASE_SETUP.md)
- [การสร้าง Admin เริ่มต้น (ADMIN_SETUP.md)](docs/ADMIN_SETUP.md)
- [การสร้างและเชื่อม Telegram Bot (TELEGRAM_SETUP.md)](docs/TELEGRAM_SETUP.md)
- [การ Deploy ขึ้น Vercel และตั้งค่า Cron (VERCEL_DEPLOYMENT.md)](docs/VERCEL_DEPLOYMENT.md)
- [คู่มือสำหรับผู้ใช้ทั่วไป (USER_GUIDE.md)](docs/USER_GUIDE.md)
- [คู่มือสำหรับผู้ดูแลระบบ (ADMIN_GUIDE.md)](docs/ADMIN_GUIDE.md)
- [การแก้ไขปัญหาที่พบบ่อย (TROUBLESHOOTING.md)](docs/TROUBLESHOOTING.md)

## หมายเหตุสำคัญเรื่องการแจ้งเตือน
- แอปพลิเคชันนี้ **ไม่ได้ไปรีเซตลิมิตจริงบนบริการภายนอก** เป็นเพียงระบบติดตามกำหนดเวลาและแจ้งเตือนที่ผู้ใช้ตั้งเอง
- สำหรับ **Vercel Hobby (Free Plan)** Cron Job รันได้สูงสุดวันละ 1 ครั้ง หากต้องการความแม่นยำระดับนาทีฟรี แนะนำใช้บริการ Cron ภายนอกฟรี เช่น `cron-job.org` ยิงมาที่ `/api/cron/process-notifications` ทุก 1–5 นาทีพร้อม Header `Authorization: Bearer <CRON_SECRET>`
