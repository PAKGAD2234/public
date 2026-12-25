insert into public.plans (code, name, price_thb, max_images, max_pages, allow_music, allow_video, allow_secret_code, link_days, features, sort_order, is_active) values
 ('basic',  'ซองจดหมาย', 29, 3, 1, false, false, false, 365, '["ข้อความ 1 หน้า","รูปสูงสุด 3 รูป","เอฟเฟกต์เปิดซอง + หัวใจลอย","ธีมสี 3 แบบ","ลิงก์ + QR อยู่ 1 ปี"]', 1, true),
 ('memory', 'ความทรงจำ', 49, 10, 5, true, false, true, 365, '["ข้อความสูงสุด 5 หน้า","รูปสูงสุด 10 รูป","เลือกเอฟเฟกต์ได้","ธีมสี 6 แบบ + ฟอนต์ 3 แบบ","เพลงประกอบ 1 เพลง","รหัสลับก่อนเปิด","ลิงก์ + QR อยู่ 1 ปี"]', 2, true),
 ('premium','พิเศษสุด', 89, 20, 10, true, true, true, 730, '["ทุกอย่างใน ความทรงจำ","รูปสูงสุด 20 รูป","วิดีโอ 1 คลิป (เร็ว ๆ นี้)","เอฟเฟกต์ทั้งหมด","ลิงก์ + QR อยู่ 2 ปี"]', 3, false);

insert into public.categories (slug, name_th, name_en, icon, sort_order) values
 ('love','บอกรัก','Love','💌',1), ('anniversary','ครบรอบ','Anniversary','💞',2),
 ('birthday','วันเกิด','Birthday','🎂',3), ('newyear','ปีใหม่','New Year','🎆',4),
 ('thankyou','ขอบคุณ','Thank You','🌷',5), ('family','ครอบครัว','Family','🏡',6),
 ('surprise','เซอร์ไพรส์','Surprise','🎁',7), ('special','โอกาสพิเศษ','Special Occasion','⭐',8);

insert into public.settings (key, value) values
 ('shop', '{"name":"ถึงเธอ","name_en":"Made for You","tagline":"ทุกสิ่งที่สร้างขึ้น ล้วนตั้งใจทำเพื่อเธอ","line":"","facebook":"","tiktok":"","email":""}'),
 ('payment', '{"method":"kshop_qr","qr_image_url":"","account_display":"ถึงเธอ (Made for You)","note":"สแกนจ่ายผ่านแอปธนาคาร แล้วแนบสลิปเพื่อยืนยัน ทีมงานตรวจสอบภายใน 30 นาที (09:00–23:00)"}');

-- 4 starter templates (2 x envelope @29, 2 x story @49). Full configs are editable in /admin.
do $$
declare
  v_basic uuid := (select id from public.plans where code='basic');
  v_memory uuid := (select id from public.plans where code='memory');
  v_t uuid; v_v uuid;
  r record;
begin
  for r in select * from (values
    ('letter-love','จดหมายถึงเธอ','เปิดซองแล้วข้อความรักค่อย ๆ เด้งขึ้นมา พร้อมหัวใจลอยเต็มจอ','love', v_basic,'envelope',1,
      '{"theme":{"bg":"linear-gradient(160deg,#ffe3ef 0%,#f3dcff 55%,#dbe8ff 100%)","envelope":"#ffd0e2","seal":"#ff4d8d"},"colors":["#ff4d8d","#b65cff","#ff8fab"],"fonts":["Mali"],"effects":["hearts"],"defaults":{"to":"ถึงเธอ","title":"ถึงเธอคนพิเศษ","message":"ขอบคุณที่อยู่ข้างกันเสมอนะ\nทุกวันที่มีเธอคือวันที่ดีที่สุดของฉัน ♡","from":"จากฉันเอง","button":"เปิดจดหมาย","color":"#ff4d8d","font":"Mali","effect":"hearts","images":[]},"editable":["to","title","message","from","button","color","images"]}'),
    ('thank-you-bloom','ขอบคุณที่มีกันเสมอ','จดหมายขอบคุณสีพาสเทล ส่งให้เพื่อน ครู หรือคนสำคัญ','thankyou', v_basic,'envelope',2,
      '{"theme":{"bg":"linear-gradient(160deg,#fff4e6 0%,#ffe3ef 50%,#e7f6ff 100%)","envelope":"#ffe7c7","seal":"#ff8fab"},"colors":["#ff8fab","#f59e0b","#60a5fa"],"fonts":["Mali"],"effects":["stars"],"defaults":{"to":"ถึงเธอ","title":"ขอบคุณนะ","message":"ขอบคุณสำหรับทุกอย่างที่ผ่านมา\nเป็นกำลังใจให้เสมอเลย 🌷","from":"","button":"เปิดอ่าน","color":"#ff8fab","font":"Mali","effect":"stars","images":[]},"editable":["to","title","message","from","button","color","images"]}'),
    ('our-memories','ความทรงจำของเรา','รวมรูปความทรงจำแบบโพลารอยด์ เล่าเรื่องได้หลายหน้า พร้อมเพลงประกอบ','anniversary', v_memory,'story',3,
      '{"theme":{"bg":"linear-gradient(170deg,#2b1747 0%,#7b3f8f 45%,#ff9fb8 100%)","envelope":"#ffd0e2","seal":"#ff4d8d"},"colors":["#ff4d8d","#b65cff","#ff8fab","#60a5fa","#f59e0b","#10b981"],"fonts":["Mali","Itim","Prompt"],"effects":["hearts","stars","confetti"],"defaults":{"to":"ถึงเธอ","title":"ความทรงจำของเรา","message":"ทุกช่วงเวลากับเธอ ฉันเก็บไว้หมดเลย","from":"","button":"เริ่มเลย","color":"#ff4d8d","font":"Mali","effect":"hearts","images":[],"pages":[{"text":"วันแรกที่เราเจอกัน"},{"text":"ทริปที่ไม่มีวันลืม"},{"text":"และจากนี้ไป ขอเดินไปด้วยกันนะ ♡"}]},"editable":["to","title","message","from","button","color","font","effect","images","pages","music","secret_code"]}'),
    ('birthday-wish','วันเกิดคนพิเศษ','การ์ดวันเกิดพร้อมคอนเฟตติ ใส่รูปและคำอวยพรได้หลายหน้า','birthday', v_memory,'story',4,
      '{"theme":{"bg":"linear-gradient(165deg,#ffe3ef 0%,#ffd6a5 60%,#fdffb6 100%)","envelope":"#ffd0e2","seal":"#ff4d8d"},"colors":["#ff4d8d","#f59e0b","#b65cff","#10b981","#60a5fa","#ef4444"],"fonts":["Mali","Itim","Prompt"],"effects":["confetti","hearts","stars"],"defaults":{"to":"สุขสันต์วันเกิดนะ","title":"Happy Birthday","message":"ขอให้ปีนี้เป็นปีที่ดีที่สุดของเธอ 🎂","from":"","button":"เป่าเทียน","color":"#ff4d8d","font":"Itim","effect":"confetti","images":[],"pages":[{"text":"ขอให้มีความสุขมาก ๆ"},{"text":"สุขภาพแข็งแรง ได้ทุกอย่างที่หวัง"}]},"editable":["to","title","message","from","button","color","font","effect","images","pages","music","secret_code"]}')
  ) as x(slug, name, descr, cat, plan, layout, sort, config)
  loop
    insert into public.templates (slug, name, description, category_id, plan_id, layout, status, sort_order)
    values (r.slug, r.name, r.descr, (select id from public.categories where slug = r.cat), r.plan, r.layout, 'published', r.sort)
    returning id into v_t;
    insert into public.template_versions (template_id, version, config) values (v_t, 1, r.config::jsonb) returning id into v_v;
    update public.templates set current_version_id = v_v where id = v_t;
  end loop;
end $$;
