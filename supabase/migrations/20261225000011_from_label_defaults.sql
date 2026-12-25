-- split "จากxxx" sender defaults into from_label (prefix the customer picks) + name
update template_versions v set config = jsonb_set(jsonb_set(v.config, '{defaults,from_label}', to_jsonb(x.lbl)), '{defaults,from}', to_jsonb(x.nm))
from (
  select v2.id,
    case when f like 'ด้วยความขอบคุณ%' then 'ด้วยความขอบคุณจาก'
         when f like 'ด้วยรัก%' then 'ด้วยรักจาก'
         else 'จาก' end as lbl,
    case when f like 'ด้วยความขอบคุณ%' or f like 'ด้วยรัก%' then 'ฉันเอง'
         when f like 'จาก%' then substr(f, 4)
         else f end as nm
  from templates t join template_versions v2 on v2.id = t.current_version_id
  cross join lateral (select coalesce(v2.config->'defaults'->>'from', '') as f) q
) x
where v.id = x.id;
