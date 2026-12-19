# การ Deploy ขึ้น Vercel และตั้งค่า Cron Job

## ขั้นตอนที่ 1: Push โค้ดขึ้น GitHub
1. สร้าง Repository ใหม่บน GitHub (แนะนำเป็น **Private**)
2. รันคำสั่ง:
   ```bash
   git init
   git add .
   git commit -m "Initial Limit Reset Tracker"
   git branch -M main
   git remote add origin https://github.com/<USERNAME>/<REPO>.git
   git push -u origin main
   ```

## ขั้นตอนที่ 2: Import เข้า Vercel
1. เข้าไปที่ https://vercel.com → **Add New → Project**
2. เลือก Repository ที่สร้างไว้
3. ตั้งค่า **Environment Variables** ให้ครบทุกตัวตามไฟล์ `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_BOT_USERNAME`
   - `TELEGRAM_WEBHOOK_SECRET`
   - `CRON_SECRET`
   - `NEXT_PUBLIC_APP_URL` (เช่น `https://your-app.vercel.app`)
4. กด **Deploy**

## ขั้นตอนที่ 3: ตั้งค่า Background Notification Scheduler
> **ข้อจำกัดสำคัญของ Vercel Hobby (แพ็กเกจฟรี)**: Vercel Cron บนแผนฟรีรันได้ถี่สุด **วันละ 1 ครั้ง** และเวลาไม่แม่นยำระดับนาที

### ทางเลือกฟรีที่แนะนำ (cron-job.org)
1. สมัครใช้งานฟรีที่ https://cron-job.org
2. กด **Create Cronjob**
3. ตั้งค่า:
   - **URL**: `https://<YOUR_APP>.vercel.app/api/cron/process-notifications`
   - **Method**: `POST` (หรือ `GET`)
   - **Schedule**: ทุกๆ `1` หรือ `5` นาที
   - **Headers**: เพิ่ม `Authorization` = `Bearer <CRON_SECRET>`
4. กด **Save** และกด **Test Run**

ผลลัพธ์ที่คาดหวัง: ได้ HTTP `200` และ JSON `{"processed":0,"sent":0,"failed":0,"cancelled":0}`

*(ความคลาดเคลื่อนของการแจ้งเตือนจะอยู่ที่ประมาณ 1–5 นาทีตามรอบความถี่ที่ตั้งไว้ ไม่สามารถรับประกันระดับวินาทีได้)*
