# การสร้างผู้ดูแลระบบคนแรก (Initial Admin Setup)

ระบบนี้ **ไม่มีหน้าสมัครสมาชิกและไม่มี Public Admin Setup Endpoint** เพื่อความปลอดภัยสูงสุด

## ขั้นตอน
1. ตรวจสอบว่าได้รัน SQL Migrations ทั้ง 3 ไฟล์บน Supabase เรียบร้อยแล้ว
2. ตรวจสอบว่า `.env.local` มีค่า `NEXT_PUBLIC_SUPABASE_URL` และ `SUPABASE_SERVICE_ROLE_KEY` ถูกต้อง
3. รันคำสั่งต่อไปนี้ใน Terminal ที่โฟลเดอร์โปรเจกต์:
   ```bash
   node --env-file=.env.local scripts/bootstrap-admin.mjs admin "StrongPassword123!" "ผู้ดูแลระบบ"
   ```
4. เปลี่ยน `StrongPassword123!` เป็นรหัสผ่านของคุณ (อย่างน้อย 10 ตัวอักษร)

## ความปลอดภัย
- สคริปต์จะตรวจสอบก่อนว่ามีบัญชี `admin` อยู่ในระบบแล้วหรือไม่ หากมีแล้วจะปฏิเสธการสร้างซ้ำโดยอัตโนมัติ
- เมื่อเข้าสู่ระบบที่ `/login` ด้วยชื่อผู้ใช้ `admin` และรหัสผ่านที่ตั้งไว้ ระบบจะพาไปยังหน้า `/admin`
