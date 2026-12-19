# คู่มือการติดตั้ง (Installation Guide)

## สิ่งที่ต้องเตรียม
1. **Node.js 20+** (แนะนำ Node.js 22 หรือ 24 LTS)
2. **Git**
3. บัญชี **Supabase**, **Telegram**, **GitHub**, และ **Vercel**

## ขั้นตอนการติดตั้ง
1. เปิด Terminal ในโฟลเดอร์โปรเจกต์ `limit-reset-tracker`
2. ติดตั้งแพ็กเกจ:
   ```bash
   npm install
   ```
   > บน Windows PowerShell หากขึ้น `PSSecurityException` ให้ใช้ `npm.cmd install` แทน
3. คัดลอกไฟล์ `.env.example` เป็น `.env.local`
4. กรอกตัวแปรสภาพแวดล้อมให้ครบ (ห้าม commit `.env.local` ขึ้น GitHub เด็ดขาด)
5. ทดสอบรันโค้ด:
   ```bash
   npm run dev
   ```
6. เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

## คำสั่งตรวจสอบคุณภาพก่อน Deploy
- ตรวจสอบ TypeScript: `npm run typecheck`
- ตรวจสอบ ESLint: `npm run lint`
- รันชุดทดสอบ: `npm test`
- Build สำหรับ Production: `npm run build`
