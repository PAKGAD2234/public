-- Two new template layouts: 'game' (win first, then read the letter) and 'paper' (receipt, wanted poster).
-- Only widens the list of allowed values: no existing row, gift, price or RLS policy changes.
-- Which game / paper a template uses is stored in template_versions.config (config.game / config.paper).
alter table public.templates
  drop constraint templates_layout_check,
  add constraint templates_layout_check check (layout in ('envelope', 'story', 'game', 'paper'));
