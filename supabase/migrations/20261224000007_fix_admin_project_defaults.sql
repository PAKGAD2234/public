-- Fix: projects created by an admin skipped the INSERT defaults (plan_id, template_version_id,
-- user_id, status), so checkout failed with "null value in column plan_id".
-- Defaults now apply to everyone; admins still bypass the draft lock and plan limits.
create or replace function public.guard_project() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans;
  v_tpl public.templates;
  v_bypass boolean := coalesce(current_setting('app.bypass_guard', true), '') = 'on';
  v_admin boolean := public.is_admin();
begin
  if v_bypass then return new; end if;

  if tg_op = 'INSERT' then
    select * into v_tpl from public.templates where id = new.template_id and (status = 'published' or v_admin);
    if v_tpl.id is null then raise exception 'template not available'; end if;
    new.user_id := coalesce(case when v_admin then new.user_id end, auth.uid());
    new.status := 'draft';
    new.plan_id := v_tpl.plan_id;
    new.template_version_id := v_tpl.current_version_id;
  elsif not v_admin then
    if old.status <> 'draft' then raise exception 'project is locked after checkout'; end if;
    new.user_id := old.user_id;
    new.status := old.status;
    new.template_id := old.template_id;
    new.template_version_id := old.template_version_id;
    new.plan_id := old.plan_id;
  end if;

  if v_admin then return new; end if;

  select * into v_plan from public.plans where id = new.plan_id;
  if jsonb_array_length(coalesce(new.content->'images', '[]'::jsonb)) > v_plan.max_images then
    raise exception 'too many images for this plan (max %)', v_plan.max_images;
  end if;
  if jsonb_array_length(coalesce(new.content->'pages', '[]'::jsonb)) > v_plan.max_pages then
    raise exception 'too many pages for this plan (max %)', v_plan.max_pages;
  end if;
  if not v_plan.allow_music then new.content := new.content - 'music'; end if;
  if not v_plan.allow_secret_code then new.content := new.content - 'secret_code'; end if;
  if length(new.content::text) > 60000 then raise exception 'content too large'; end if;
  return new;
end $$;

revoke execute on function public.guard_project() from public, anon, authenticated;

-- backfill drafts that were created while the bug was live
select set_config('app.bypass_guard', 'on', true);
update public.projects p
   set plan_id = coalesce(p.plan_id, t.plan_id),
       template_version_id = coalesce(p.template_version_id, t.current_version_id)
  from public.templates t
 where t.id = p.template_id and (p.plan_id is null or p.template_version_id is null);
