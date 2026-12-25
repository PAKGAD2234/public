-- ===== Omise (PromptPay) gateway =====
-- Edge Functions create the charge and confirm it with Omise server-to-server;
-- only the service role can mark an order paid through fulfill_order().

alter table public.orders
  add column if not exists provider text not null default 'slip' check (provider in ('slip', 'omise')),
  add column if not exists charge_id text unique;

-- Shared "mark paid + create gift link" step (was inline in admin_review_order).
-- Idempotent: calling it twice for the same order returns the same token.
create or replace function public.fulfill_order(p_order_id uuid, p_actor uuid default null, p_note text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; v_proj public.projects; v_plan public.plans; v_tpl public.templates; v_ver public.template_versions; v_token text; v_link public.gift_links;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then raise exception 'order not found'; end if;
  select * into v_proj from public.projects where id = v_order.project_id;

  select * into v_link from public.gift_links where project_id = v_proj.id;
  if v_order.status = 'paid' and v_link.id is not null then
    return json_build_object('status', 'paid', 'token', v_link.token);
  end if;

  select * into v_plan from public.plans where id = v_order.plan_id;
  select * into v_tpl from public.templates where id = v_proj.template_id;
  select * into v_ver from public.template_versions where id = coalesce(v_proj.template_version_id, v_tpl.current_version_id);

  perform set_config('app.bypass_guard', 'on', true);
  update public.orders set status = 'paid', paid_at = coalesce(paid_at, now()), note = coalesce(p_note, note), reviewed_by = p_actor where id = p_order_id;
  update public.projects set status = 'paid' where id = v_proj.id;
  perform set_config('app.bypass_guard', 'off', true);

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
  insert into public.activity_log(actor, action, detail)
  values (p_actor, 'order_paid', json_build_object('order', p_order_id, 'provider', v_order.provider));
  return json_build_object('status', 'paid', 'token', v_link.token);
end $$;

revoke execute on function public.fulfill_order(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.fulfill_order(uuid, uuid, text) to service_role;

-- Admin approval now delegates to fulfill_order (behaviour unchanged).
create or replace function public.admin_review_order(p_order_id uuid, p_approve boolean, p_note text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then raise exception 'order not found'; end if;

  if not p_approve then
    perform set_config('app.bypass_guard', 'on', true);
    update public.orders set status = 'rejected', note = p_note, reviewed_by = auth.uid() where id = p_order_id;
    update public.projects set status = 'draft' where id = v_order.project_id;
    perform set_config('app.bypass_guard', 'off', true);
    insert into public.activity_log(actor, action, detail) values (auth.uid(), 'order_rejected', json_build_object('order', p_order_id, 'note', p_note));
    return json_build_object('status', 'rejected');
  end if;

  return public.fulfill_order(p_order_id, auth.uid(), p_note);
end $$;
