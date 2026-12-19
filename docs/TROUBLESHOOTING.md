# การแก้ไขปัญหาที่พบบ่อย (Troubleshooting)

1. **ล็อกอินไม่สำเร็จทั้งที่รหัสผ่านถูก**
   - ตรวจสอบว่าบัญชีมีสถานะ `active` ในตาราง `profiles` (ไม่ถูกปิดใช้งาน)
   - หากลองผิดเกิน 10 ครั้งใน 15 นาที ระบบจะติด Rate Limit (`429`) ให้รอสักครู่แล้วลองใหม่
2. **สร้างลิงก์เชื่อมต่อ Telegram ไม่ได้**
   - ตรวจสอบว่าตั้งค่า `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, และ `TELEGRAM_WEBHOOK_SECRET` บนเซิร์ฟเวอร์ครบแล้ว
3. **กด Start ใน Telegram แล้วเว็บยังขึ้นไม่เชื่อมต่อ**
   - ตรวจสอบว่าตั้งค่า Telegram Webhook ชี้มาที่ `https://<DOMAIN>/api/telegram/webhook` แล้ว
   - ตรวจสอบว่าลิงก์ยังไม่หมดอายุ (มีอายุ 10 นาทีและใช้ได้ครั้งเดียว)
4. **ไม่แจ้งเตือนอัตโนมัติเมื่อปิดเบราว์เซอร์**
   - ตรวจสอบว่าได้ตั้งค่า Cron Scheduler (เช่น `cron-job.org`) ยิงมาที่ `/api/cron/process-notifications` พร้อม `Authorization: Bearer <CRON_SECRET>`
   - ตรวจสอบว่ามี Telegram ของผู้ใช้นั้นเชื่อมต่อและเปิดสถานะการแจ้งเตือนอยู่
   - ตรวจสอบหน้า `/admin/notifications` เพื่อดูข้อความ `last_error` ของงานที่ล้มเหลว
