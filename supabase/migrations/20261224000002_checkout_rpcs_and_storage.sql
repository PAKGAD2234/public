-- ===== Checkout RPCs (price is always computed on the server) =====
create or replace function public.create_order(p_project_id uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare v_proj public.projects; v_plan public.plans; v_order public.orders;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select * into v_proj from public.projects where id = p_project_id and user_id = auth.uid();
  if v_proj.id is null then raise exception 'project not found'; end if;
  if v_proj.status = 'paid' then raise exception 'already paid'; end if;

  select * into v_order from public.orders
   where project_id = v_proj.id and status in ('pending','awaiting_review','rejected')
   order by created_at desc limit 1;
  if v_order.id is not null then return v_order; end if;

  select * into v_plan from public.plans where id = v_proj.plan_id;
  insert into public.orders(user_id, project_id, plan_id, amount_thb)
  values (auth.uid(), v_proj.id, v_plan.id, v_plan.price_thb)
  returning * into v_order;
  return v_order;
end $$;

create or replace function public.submit_slip(p_order_id uuid, p_slip_path text, p_reference text default null) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  if p_slip_path is null or p_slip_path not like auth.uid()::text || '/%' then raise exception 'invalid slip path'; end if;
  select * into v_order from public.orders where id = p_order_id and user_id = auth.uid();
  if v_order.id is null then raise exception 'order not found'; end if;
  if v_order.status not in ('pending','rejected') then raise exception 'order is not awaiting a slip'; end if;
  if p_reference is not null and exists (select 1 from public.orders where reference = p_reference and id <> p_order_id and status in ('awaiting_review','paid')) then
    raise exception 'this transfer reference was already used';
  end if;

  update public.orders set slip_path = p_slip_path, reference = nullif(trim(p_reference), ''), status = 'awaiting_review', note = null
   where id = p_order_id returning * into v_order;

  perform set_config('app.bypass_guard', 'on', true);
  update public.projects set status = 'pending_payment' where id = v_order.project_id;
  perform set_config('app.bypass_guard', 'off', true);
  return v_order;
end $$;

create or replace function public.admin_review_order(p_order_id uuid, p_approve boolean, p_note text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; v_proj public.projects; v_plan public.plans; v_tpl public.templates; v_ver public.template_versions; v_token text; v_link public.gift_links;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then raise exception 'order not found'; end if;
  select * into v_proj from public.projects where id = v_order.project_id;

  perform set_config('app.bypass_guard', 'on', true);
  if not p_approve then
    update public.orders set status = 'rejected', note = p_note, reviewed_by = auth.uid() where id = p_order_id;
    update public.projects set status = 'draft' where id = v_proj.id;
    insert into public.activity_log(actor, action, detail) values (auth.uid(), 'order_rejected', json_build_object('order', p_order_id, 'note', p_note));
    return json_build_object('status', 'rejected');
  end if;

  select * into v_plan from public.plans where id = v_order.plan_id;
  select * into v_tpl from public.templates where id = v_proj.template_id;
  select * into v_ver from public.template_versions where id = coalesce(v_proj.template_version_id, v_tpl.current_version_id);

  update public.orders set status = 'paid', paid_at = now(), note = p_note, reviewed_by = auth.uid() where id = p_order_id;
  update public.projects set status = 'paid' where id = v_proj.id;

  select * into v_link from public.gift_links where project_id = v_proj.id;
  if v_link.id is null then
    v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/=', '-_');
    insert into public.gift_links(project_id, token, content_snapshot, secret_code, expires_at)
    values (v_proj.id, v_token,
            jsonb_build_object('layout', v_tpl.layout, 'template_name', v_tpl.name,
                               'config', coalesce(v_ver.config, '{}'::jsonb),
                               'content', v_proj.content - 'secret_code'),
            nullif(v_proj.content->>'secret_code', ''),
            now() + make_interval(days => v_plan.link_days))
    returning * into v_link;
  end if;
  insert into public.activity_log(actor, action, detail) values (auth.uid(), 'order_paid', json_build_object('order', p_order_id));
  return json_build_object('status', 'paid', 'token', v_link.token);
end $$;

create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = '' as $$
declare v json; v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select json_build_object(
    'users', (select count(*) from public.profiles),
    'templates', (select count(*) from public.templates),
    'projects', (select count(*) from public.projects),
    'orders', (select count(*) from public.orders),
    'awaiting', (select count(*) from public.orders where status = 'awaiting_review'),
    'today', (select coalesce(sum(amount_thb),0) from public.orders where status='paid' and (paid_at at time zone 'Asia/Bangkok')::date = v_today),
    'month', (select coalesce(sum(amount_thb),0) from public.orders where status='paid' and date_trunc('month', paid_at at time zone 'Asia/Bangkok') = date_trunc('month', now() at time zone 'Asia/Bangkok')),
    'total', (select coalesce(sum(amount_thb),0) from public.orders where status='paid'),
    'daily', (select coalesce(json_agg(d order by d.day), '[]'::json) from (
        select g::date as day,
               (select coalesce(sum(amount_thb),0) from public.orders o where o.status='paid' and (o.paid_at at time zone 'Asia/Bangkok')::date = g::date) as amount
        from generate_series(v_today - 13, v_today, interval '1 day') g) d),
    'top_templates', (select coalesce(json_agg(t), '[]'::json) from (
        select tp.name, count(*) as sold from public.orders o join public.projects p on p.id = o.project_id join public.templates tp on tp.id = p.template_id
        where o.status = 'paid' group by tp.name order by sold desc limit 5) t),
    'by_plan', (select coalesce(json_agg(b), '[]'::json) from (
        select pl.name, count(*) as orders, sum(o.amount_thb) as amount from public.orders o join public.plans pl on pl.id = o.plan_id
        where o.status = 'paid' group by pl.name) b)
  ) into v;
  return v;
end $$;

create or replace function public.admin_publish_version(p_template_id uuid, p_config jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_next int; v_id uuid;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select coalesce(max(version),0) + 1 into v_next from public.template_versions where template_id = p_template_id;
  insert into public.template_versions(template_id, version, config) values (p_template_id, v_next, p_config) returning id into v_id;
  update public.templates set current_version_id = v_id where id = p_template_id;
  return v_id;
end $$;

revoke execute on function public.create_order(uuid), public.submit_slip(uuid, text, text),
  public.admin_review_order(uuid, boolean, text), public.admin_stats(), public.admin_publish_version(uuid, jsonb)
  from public, anon;
grant execute on function public.create_order(uuid), public.submit_slip(uuid, text, text),
  public.admin_review_order(uuid, boolean, text), public.admin_stats(), public.admin_publish_version(uuid, jsonb)
  to authenticated;
revoke execute on function public.handle_new_user(), public.guard_project() from public, anon, authenticated;

-- ===== Storage =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('template-assets', 'template-assets', true, 52428800, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg']),
  ('project-media', 'project-media', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('payment-slips', 'payment-slips', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "template assets admin write" on storage.objects for insert to authenticated
  with check (bucket_id = 'template-assets' and (select public.is_admin()));
create policy "template assets admin update" on storage.objects for update to authenticated
  using (bucket_id = 'template-assets' and (select public.is_admin()));
create policy "template assets admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'template-assets' and (select public.is_admin()));

create policy "project media own read" on storage.objects for select to authenticated
  using (bucket_id = 'project-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
create policy "project media own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "project media own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'project-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "slips own read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-slips' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
create policy "slips own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-slips' and (storage.foldername(name))[1] = (select auth.uid())::text);
