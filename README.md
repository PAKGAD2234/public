# 💌 ถึงเธอ · Made for You

แพลตฟอร์มสร้างของขวัญดิจิทัล — เลือกเทมเพลต ใส่รูปและข้อความ จ่ายผ่าน QR แล้วได้ลิงก์ + QR ไปให้คนพิเศษ
*ทุกสิ่งที่สร้างขึ้น ล้วนตั้งใจทำเพื่อเธอ ♡*

React 19 + Vite + TypeScript · Supabase (Auth, Postgres + RLS, Storage, Edge Functions)

## เริ่มใช้งานบนเครื่อง

```bash
npm install
cp .env.example .env.local     # ค่าในไฟล์นี้เป็น publishable key ใช้ฝั่งเว็บได้ปลอดภัย
npm run dev                    # เปิด http://localhost:3000
```

## สิ่งที่ตั้งค่าใน Supabase ไว้แล้ว (project `thuengthoe`, ref `ucbdthylncwpweeiapxa`)

- ตาราง 12 ตาราง + RLS ครบทุกตาราง (ดู `supabase/migrations`)
- RPC: `create_order`, `submit_slip`, `admin_review_order`, `admin_stats`, `admin_publish_version`
- Trigger บังคับขีดจำกัดตามแพ็กเกจ และล็อกผลงานหลังส่งชำระเงิน
- Storage: `template-assets` (สาธารณะ แอดมินเขียน), `project-media` และ `payment-slips` (ส่วนตัว แยกโฟลเดอร์ตามผู้ใช้)
- Edge Function `gift` สำหรับหน้าเปิดของขวัญ `/g/<token>` (ผู้รับไม่ต้องล็อกอิน)
- ข้อมูลเริ่มต้น: แพ็กเกจ 29 / 49 / 89 (89 ปิดไว้), 8 หมวดหมู่, 4 เทมเพลตตัวอย่าง

## สิ่งที่เจ้าของร้านต้องทำเอง (ครั้งเดียว)

1. **ตั้งตัวเองเป็นแอดมิน** — สมัครสมาชิกในเว็บก่อน แล้วรันใน Supabase → SQL Editor
   ```sql
   insert into public.admins(user_id) select id from auth.users where email = 'อีเมลของคุณ';
   ```
2. **Auth → URL Configuration** — ตั้ง Site URL เป็นโดเมนจริง และเพิ่ม `http://localhost:3000/**` กับ `https://โดเมน/**` ใน Redirect URLs
3. **Google Login (ไม่บังคับ)** — Auth → Providers → Google ใส่ Client ID/Secret จาก Google Cloud
4. **อีเมล** — Supabase ส่งอีเมลฟรีได้จำนวนจำกัดต่อชั่วโมง ก่อนเปิดขายจริงให้ตั้ง Custom SMTP (เช่น Resend) ใน Auth → SMTP
5. **QR ชำระเงิน** — เข้า `/admin/settings` อัปโหลดรูป QR จากแอป K SHOP
6. **Deploy** — import repo นี้ใน Vercel ใส่ env 2 ตัวจาก `.env.example` แล้ว Deploy

## Flow การทำงาน

ลูกค้า: หน้าแรก → เลือกเทมเพลต (ดูคลิปตัวอย่าง) → ปรับแต่ง + Preview → บันทึก → ชำระเงิน (สแกน Payment QR + แนบสลิป)
แอดมิน: `/admin/orders` → ดูสลิป → เช็กยอดในแอป K SHOP → อนุมัติ → ระบบสร้าง Gift Link + Gift QR อัตโนมัติ
ผู้รับ: สแกน Gift QR → `/g/<token>` → (กรอกรหัสลับถ้ามี) → เปิดซอง 💌

## เพิ่มเทมเพลตใหม่ (ไม่ต้องแก้โค้ด)

`/admin/templates` → **+ อัปโหลดเทมเพลตใหม่** → ใส่ชื่อ หมวด แพ็กเกจ เลือก layout → อัปโหลดภาพปก + คลิปตัวอย่าง →
ตั้งข้อความเริ่มต้น สี ฟอนต์ เอฟเฟกต์ → ติ๊กฟิลด์ที่ลูกค้าแก้ได้ → ดู Preview → **บันทึกและเผยแพร่** → ขึ้นหน้าร้านทันที

ทุกครั้งที่แก้การตั้งค่า ระบบสร้างเวอร์ชันใหม่ ผลงานเก่าของลูกค้าจะไม่เปลี่ยนตาม

## โครงสร้างโค้ด

```
src/
  components/GiftRenderer.tsx   ตัวแสดงผลกลางของทุกเทมเพลต (envelope, story)
  components/Effects.tsx        หัวใจ / ดาว / คอนเฟตติ
  pages/                        Home, Gallery, Editor, Checkout, Account, GiftView, Login
  admin/                        Dashboard, Orders, Templates, TemplateEdit, Customers, Music, Settings
  lib/                          supabase client, auth, data helpers, media upload, types
supabase/migrations             SQL ทั้งหมดที่ใช้สร้างฐานข้อมูล
supabase/functions/gift         Edge Function หน้าเปิดของขวัญ
docs/PROMPT.md                  พรอมต์หลักสำหรับให้ AI พัฒนาต่อ
```

## ความปลอดภัย (สรุป)

- ราคาและสถานะการชำระเงินคำนวณ/เปลี่ยนที่ฐานข้อมูลเท่านั้น ฝั่งเว็บแก้ไม่ได้
- ลูกค้าเห็นได้เฉพาะงานของตัวเอง รูปเก็บแบบส่วนตัว ผู้รับเห็นผ่านลิงก์ชั่วคราว 6 ชม.
- ลิงก์ของขวัญเป็น token สุ่ม 24 ตัวอักษร
- เลขอ้างอิงสลิปใช้ซ้ำไม่ได้
- คำเตือน advisor ที่เหลือเป็นฟังก์ชันที่ตั้งใจให้เรียกได้ และตรวจสิทธิ์ภายในเองทุกตัว
