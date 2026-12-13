# หารนะเพื่อน (Harn Na Phuean System)

เว็บแอปเปิดวงหารบิลกับเพื่อน แยกสายดื่ม/ไม่ดื่ม และสรุปยอดโอนพร้อม QR พร้อมเพย์

## การเชื่อมต่อ Supabase (สำหรับแชร์ลิงก์วงข้ามเครื่องและซิงก์แบบเรียลไทม์)

1. สร้างโปรเจกต์ใน [Supabase](https://supabase.com)
2. เปิด **SQL Editor** ใน Supabase Dashboard แล้วรันไฟล์ [`supabase/schema.sql`](supabase/schema.sql) เพื่อสร้างตาราง (`events`, `members`, `bills`, `bill_items`), Storage bucket (`slips`) และเปิด Realtime
3. คัดลอก [`apps/web/.env.example`](apps/web/.env.example) เป็น `apps/web/.env.local` แล้วใส่ค่าจาก **Project Settings → API** (รองรับทั้ง `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   ```
4. รันโปรเจกต์:
   ```bash
   npm run dev
   ```

> **หมายเหตุ:** หากยังไม่ได้ตั้งค่า `.env.local` แอปจะทำงานในโหมดเก็บข้อมูลในเบราว์เซอร์ (`localStorage`) อัตโนมัติ

## Adding shadcn/ui components

```bash
npx shadcn@latest add button -c apps/web
```
