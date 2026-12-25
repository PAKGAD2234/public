-- 29-baht envelope cards: each starts with one of the animated envelope designs
-- (src/components/Envelopes.tsx) and lets the customer pick any other design.

do $$
declare
  v_plan uuid := (select id from public.plans where code = 'basic');
  v_t uuid; v_v uuid; r record;
  v_edit jsonb := '["to","title","message","from","button","color","images","effect","envelope"]';
begin
  -- existing two envelope cards get a design + the envelope choice (new version; old gifts keep theirs)
  for r in select * from (values
    ('letter-love', 'classic'), ('thank-you-bloom', 'mint')
  ) as x(slug, env) loop
    select id into v_t from public.templates where slug = r.slug;
    continue when v_t is null;
    insert into public.template_versions (template_id, version, config)
    select v_t, coalesce(max(tv.version), 0) + 1,
           jsonb_set(jsonb_set(coalesce((select config from public.template_versions where id = t.current_version_id), '{}'),
             '{defaults,envelope}', to_jsonb(r.env)), '{editable}', v_edit)
      from public.templates t left join public.template_versions tv on tv.template_id = t.id
     where t.id = v_t group by t.id, t.current_version_id
    returning id into v_v;
    update public.templates set current_version_id = v_v, cover_url = null where id = v_t;
  end loop;

  for r in select * from (values
    ('kitty-mail-love', 'เหมียวส่งจดหมายรัก', 'น้องแมวแอบโผล่มาส่งจดหมายให้ เปิดซองแล้วข้อความรักค่อย ๆ เด้งขึ้นมา', 'love', 3, 'kitty-mail', 'hearts',
      '["#e0607b","#ff8fab","#c86b4f"]', 'ถึงเธอ', 'มีจดหมายมาส่งจ้า', 'เหมียวบอกว่า มีคนคิดถึงเธอมากเลยนะ' || chr(10) || 'วันนี้ก็ขอให้เป็นวันที่ดีของเธอ', 'จากเค้าเอง', 'เปิดจดหมาย'),
    ('lavender-bow', 'โบว์ม่วงแทนใจ', 'ซองลาเวนเดอร์ผูกโบว์ พร้อมดาวดวงน้อยแกว่งไปมา เหมาะกับเซอร์ไพรส์เล็ก ๆ', 'surprise', 4, 'ribbon', 'stars',
      '["#8a63e6","#b07cf0","#e0607b"]', 'ถึงคนพิเศษ', 'เซอร์ไพรส์!', 'ของขวัญชิ้นเล็ก ๆ จากใจ' || chr(10) || 'ขอบคุณที่ทำให้ทุกวันสดใสนะ', 'จากฉัน', 'แกะโบว์เลย'),
    ('kraft-daisy-thanks', 'ขอบคุณจากใจ ดอกเดซี่', 'ซองกระดาษคราฟต์ผูกเชือก ปิดตราครั่งรูปหัวใจ มีดอกเดซี่ไหวไปมา', 'thankyou', 5, 'kraft', 'hearts',
      '["#b8573f","#d97757","#7a9a4a"]', 'ถึงคุณ', 'ขอบคุณนะ', 'ขอบคุณสำหรับทุกความช่วยเหลือ' || chr(10) || 'และทุกรอยยิ้มที่มอบให้กัน', 'ด้วยความขอบคุณ', 'เปิดอ่าน'),
    ('from-space', 'คิดถึงไกลถึงดวงดาว', 'จดหมายจากอวกาศ นักบินอวกาศตัวจิ๋วลอยมาส่ง เหมาะกับคนที่อยู่ไกลกัน', 'special', 6, 'space', 'stars',
      '["#4a7fd6","#8a63e6","#e0607b"]', 'ถึงเธอที่อยู่ไกล', 'คิดถึงนะ', 'ต่อให้อยู่ไกลกันแค่ไหน' || chr(10) || 'ความคิดถึงก็ส่งไปถึงเธอได้เสมอ', 'จากดาวดวงนี้', 'รับจดหมาย'),
    ('kitty-sorry', 'ง้อด้วยเหมียว', 'ซองหน้าแมวโบกมือขอโทษ ใช้ง้อหรือบอกคิดถึงแบบน่ารัก ๆ', 'special', 7, 'kitty-face', 'hearts',
      '["#d9706b","#e0607b","#c88a5a"]', 'ถึงเธอ', 'หายงอนนะ', 'ขอโทษนะที่ทำให้ไม่สบายใจ' || chr(10) || 'ยกโทษให้เค้าน้า เหมียว', 'จากคนสำนึกผิด', 'เปิดซองหน่อยน้า'),
    ('goodnight-moon', 'ฝันดีนะคนเก่ง', 'ซองท้องฟ้ายามค่ำ ดาวระยิบระยับ ปิดผนึกด้วยพระจันทร์ เหมาะส่งก่อนนอน', 'love', 8, 'night', 'stars',
      '["#6b5bd6","#e0607b","#4a7fd6"]', 'ถึงคนเก่ง', 'ฝันดีนะ', 'วันนี้เหนื่อยมามากแล้ว' || chr(10) || 'พักผ่อนให้เต็มที่ ฝันดีนะคนดี', 'จากคนที่ห่วงเธอ', 'เปิดก่อนนอน'),
    ('birthday-party', 'สุขสันต์วันเกิดนะ', 'ซองปาร์ตี้สีเหลืองพาสเทล ลูกโป่งลอย คอนเฟตติโปรยรอบซอง', 'birthday', 9, 'party', 'confetti',
      '["#e57a3c","#e0607b","#4a9fd6"]', 'ถึงเจ้าของวันเกิด', 'Happy Birthday!', 'สุขสันต์วันเกิดนะ' || chr(10) || 'ขอให้มีความสุขมาก ๆ สุขภาพแข็งแรง' || chr(10) || 'สมหวังทุกอย่างที่ตั้งใจ', 'จากฉันเอง', 'เปิดของขวัญ'),
    ('strawberry-sweet', 'หวานใจสตรอว์เบอร์รี่', 'ซองชมพูลายจุดกลิ่นสตรอว์เบอร์รี่นม หวานน่ารักสำหรับคนพิเศษ', 'anniversary', 10, 'strawberry', 'hearts',
      '["#e04a68","#ff8fab","#c0507a"]', 'ถึงหวานใจ', 'ครบรอบแล้วนะ', 'ขอบคุณที่อยู่ข้างกันมาตลอด' || chr(10) || 'รักเธอมากกว่าเมื่อวาน และน้อยกว่าพรุ่งนี้', 'จากคนของเธอ', 'เปิดเลย'),
    ('newyear-wish', 'สวัสดีปีใหม่', 'ซองฟ้าคืนส่งท้ายปี ดาวกะพริบ คอนเฟตติฉลองปีใหม่', 'newyear', 11, 'night', 'confetti',
      '["#6b5bd6","#e57a3c","#e0607b"]', 'ถึงคนสำคัญ', 'สวัสดีปีใหม่!', 'ปีใหม่นี้ขอให้มีแต่เรื่องดี ๆ' || chr(10) || 'มีความสุข สุขภาพแข็งแรงตลอดปีนะ', 'ด้วยรัก', 'เปิดคำอวยพร'),
    ('family-love', 'ถึงครอบครัวที่รัก', 'ซองคราฟต์อบอุ่นผูกเชือก มีป้ายหัวใจห้อย ส่งให้พ่อ แม่ หรือคนในบ้าน', 'family', 12, 'kraft', 'hearts',
      '["#b8573f","#e0607b","#7a9a4a"]', 'ถึงพ่อกับแม่', 'รักนะครับ/ค่ะ', 'ขอบคุณที่ดูแลกันมาตลอด' || chr(10) || 'ขอให้พ่อกับแม่สุขภาพแข็งแรงนะ', 'จากลูก', 'เปิดอ่าน')
  ) as x(slug, name, descr, cat, sort, env, fx, colors, d_to, d_title, d_msg, d_from, d_btn) loop
    continue when exists (select 1 from public.templates where slug = r.slug);
    insert into public.templates (slug, name, description, category_id, plan_id, layout, status, sort_order)
    values (r.slug, r.name, r.descr, (select id from public.categories where slug = r.cat), v_plan, 'envelope', 'published', r.sort)
    returning id into v_t;
    insert into public.template_versions (template_id, version, config) values (v_t, 1, jsonb_build_object(
      'theme', jsonb_build_object('bg', 'linear-gradient(160deg,#ffe4ec 0%,#ffeef3 55%,#fff4ea 100%)', 'envelope', '#ffd0e2', 'seal', '#f0577c'),
      'colors', r.colors::jsonb,
      'fonts', '["Mali","Itim"]'::jsonb,
      'effects', case when r.fx = 'hearts' then '["hearts","stars"]'::jsonb else jsonb_build_array(r.fx, 'hearts') end,
      'editable', v_edit,
      'defaults', jsonb_build_object('to', r.d_to, 'title', r.d_title, 'message', r.d_msg, 'from', r.d_from, 'button', r.d_btn,
        'color', (r.colors::jsonb)->>0, 'font', 'Mali', 'effect', r.fx, 'envelope', r.env, 'images', '[]'::jsonb)
    )) returning id into v_v;
    update public.templates set current_version_id = v_v where id = v_t;
  end loop;
end $$;
