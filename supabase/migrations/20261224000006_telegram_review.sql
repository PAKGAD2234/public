-- ===== Telegram slip review =====
-- The "telegram" Edge Function posts each slip to the owner's chat with Approve / Reject buttons.
-- Only the service role touches this table (RLS on, no policies).
create table if not exists public.telegram_config (
  id int primary key default 1 check (id = 1),
  chat_id bigint not null,
  updated_at timestamptz not null default now()
);
alter table public.telegram_config enable row level security;

alter table public.orders
  add column if not exists slip_hash text,
  add column if not exists tg_message_id bigint;
create index if not exists orders_slip_hash_idx on public.orders(slip_hash);

-- Shared reject step (service role from Telegram, or admin_review_order).
create or replace function public.reject_order(p_order_id uuid, p_actor uuid default null, p_note text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then raise exception 'order not found'; end if;
  if v_order.status = 'paid' then return json_build_object('status', 'paid'); end if;
  perform set_config('app.bypass_guard', 'on', true);
  update public.orders set status = 'rejected', note = p_note, reviewed_by = p_actor where id = p_order_id;
  update public.projects set status = 'draft' where id = v_order.project_id;
  perform set_config('app.bypass_guard', 'off', true);
  insert into public.activity_log(actor, action, detail) values (p_actor, 'order_rejected', json_build_object('order', p_order_id, 'note', p_note));
  return json_build_object('status', 'rejected');
end $$;

revoke execute on function public.reject_order(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.reject_order(uuid, uuid, text) to service_role;

create or replace function public.admin_review_order(p_order_id uuid, p_approve boolean, p_note text default null) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_approve then return public.fulfill_order(p_order_id, auth.uid(), p_note); end if;
  return public.reject_order(p_order_id, auth.uid(), p_note);
end $$;
