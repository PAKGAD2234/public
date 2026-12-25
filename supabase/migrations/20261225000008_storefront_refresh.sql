-- Storefront refresh: preview mock-up images per template, Lordicon category icons, starter covers.

-- Images shown on the template page ("what it looks like inside"); the owner uploads them in admin.
alter table public.templates add column if not exists preview_images text[] not null default '{}';
alter table public.templates add constraint templates_preview_images_max check (cardinality(preview_images) <= 12) not valid;
alter table public.templates validate constraint templates_preview_images_max;

-- categories.icon now holds a Lordicon key (https://cdn.lordicon.com/<key>.json); emoji still render as before
update public.categories set icon = v.icon from (values
  ('love', 'bgtwmaiu'), ('anniversary', 'gcpjssdi'), ('birthday', 'hygrgdih'), ('newyear', 'zwhtczso'),
  ('thankyou', 'tvzhtfne'), ('family', 'dznelzdk'), ('surprise', 'hwfggmas'), ('special', 'edplgash')
) as v(slug, icon) where categories.slug = v.slug;

-- starter covers served from the site's /covers folder; replaceable from admin
update public.templates set cover_url = '/covers/' || slug || '.svg'
 where cover_url is null and slug in ('letter-love', 'thank-you-bloom', 'our-memories', 'birthday-wish');
