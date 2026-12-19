# การตั้งค่า Supabase (Supabase Setup)

## ขั้นตอนที่ 1: สร้างโปรเจกต์
1. เข้าไปที่ https://supabase.com และเข้าสู่ระบบ
2. กด **New project** ตั้งชื่อโปรเจกต์ (เช่น `limit-reset-tracker`) และเลือก Region ที่ใกล้ประเทศไทยที่สุด (เช่น Singapore `ap-southeast-1`)
3. ตั้งรหัสผ่านฐานข้อมูลและจดเก็บไว้ในที่ปลอดภัย

## ขั้นตอนที่ 2: ปิดการสมัครสมาชิกสาธารณะ (Public Signups)
1. ไปที่ **Authentication → Providers → Email**
2. ปิดตัวเลือก **Enable signups** เพื่อไม่ให้บุคคลภายนอกสมัครสมาชิกเองได้ (ให้ Admin สร้างเท่านั้น)

## ขั้นตอนที่ 3: รัน SQL Migrations
ไปที่เมนู **SQL Editor → New query** แล้วคัดลอกเนื้อหาจากไฟล์ทั้ง 3 ไฟล์รันตามลำดับ:
1. `supabase/migrations/20261219000001_initial_schema.sql`
2. `supabase/migrations/20261219000002_rls_policies.sql`
3. `supabase/migrations/20261219000003_functions_and_seed.sql`

ผลลัพธ์ที่คาดหวัง: ตารางทั้ง 11 ตารางถูกสร้างครบ เปิด RLS ทุกตาราง และมีค่าเริ่มต้น `default_reminders` ในตาราง `system_settings`

## ขั้นตอนที่ 4: คัดลอก API Keys ไปใส่ใน `.env.local`
ไปที่ **Project Settings → API** แล้วคัดลอก:
- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY` *(ใช้เฉพาะฝั่ง Server เท่านั้น ห้ามส่งออกฝั่ง Browser)*
