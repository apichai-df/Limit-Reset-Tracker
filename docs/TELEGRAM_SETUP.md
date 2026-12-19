# การสร้างและตั้งค่า Telegram Bot ส่วนกลาง (Telegram Setup)

ระบบใช้ **Telegram Bot ตัวเดียว** สำหรับทุกผู้ใช้ โดยผู้ใช้แต่ละคนจะเชื่อมต่อบัญชีส่วนตัวของตัวเองผ่าน Deep Link

## ขั้นตอนที่ 1: สร้าง Bot ด้วย @BotFather
1. เปิดแอป Telegram ค้นหา **@BotFather**
2. ส่งคำสั่ง `/newbot`
3. ตั้งชื่อบอทที่แสดง (เช่น `Limit Reset Notify`)
4. ตั้ง Username บอทที่ลงท้ายด้วย `bot` (เช่น `LimitResetNotifyBot`)
5. คัดลอก **HTTP API Token** นำไปใส่ใน `.env.local` และ Vercel ที่ตัวแปร `TELEGRAM_BOT_TOKEN`
6. นำ Username (ไม่ต้องใส่ `@`) ไปใส่ใน `TELEGRAM_BOT_USERNAME`

## ขั้นตอนที่ 2: สร้าง Secret Token สำหรับ Webhook
สุ่มสตริงความยาวอย่างน้อย 32 ตัวอักษร (เช่นใช้คำสั่ง `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`) แล้วนำไปใส่ที่ `TELEGRAM_WEBHOOK_SECRET`

## ขั้นตอนที่ 3: ตั้งค่า Webhook URL (หลัง Deploy ขึ้น Vercel แล้ว)
รันคำสั่งนี้ใน Terminal (แทนที่ `<BOT_TOKEN>`, `<YOUR_DOMAIN>`, `<WEBHOOK_SECRET>`):
```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<YOUR_DOMAIN>/api/telegram/webhook",
    "secret_token": "<WEBHOOK_SECRET>"
  }'
```

ผลลัพธ์ที่คาดหวัง: `{"ok":true,"result":true,"description":"Webhook was set"}`

## ข้อผิดพลาดที่พบบ่อย
- **401 Unauthorized ที่ Webhook**: ค่า `TELEGRAM_WEBHOOK_SECRET` บน Vercel ไม่ตรงกับค่า `secret_token` ที่ส่งตอนเรียก `setWebhook`
- **ไม่ได้รับข้อความตอบกลับ**: ตรวจสอบว่า Webhook URL ใช้ `https://` และไม่มี `/` ต่อท้ายเกิน
