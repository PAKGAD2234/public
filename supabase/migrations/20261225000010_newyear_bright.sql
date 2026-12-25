-- New Year card: bright "ปีใหม่สดใส" envelope with fireworks instead of the night-sky one.
do $$
declare v_t uuid; v_v uuid;
begin
  select id into v_t from public.templates where slug = 'newyear-wish';
  if v_t is null then return; end if;
  insert into public.template_versions (template_id, version, config)
  select v_t, (select coalesce(max(version), 0) + 1 from public.template_versions where template_id = v_t),
         jsonb_set(jsonb_set(jsonb_set(jsonb_set(tv.config,
           '{defaults,envelope}', '"newyear"'),
           '{defaults,color}', '"#ef6a3f"'),
           '{colors}', '["#ef6a3f","#e0607b","#3f9ed6"]'),
           '{effects}', '["confetti","stars"]')
    from public.templates t join public.template_versions tv on tv.id = t.current_version_id
   where t.id = v_t
  returning id into v_v;
  update public.templates
     set current_version_id = v_v,
         description = 'ซองปีใหม่สีสดใส พลุสีพาสเทลแตกรอบซอง เปิดแล้วคอนเฟตติโปรยฉลองปีใหม่'
   where id = v_t;
end $$;
