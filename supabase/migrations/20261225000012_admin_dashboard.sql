-- Executive dashboard: one call returns KPIs for a period (vs the previous period of equal length),
-- the daily series, funnel, mix, peak hours and recent orders. Times are Bangkok local.
create or replace function public.admin_dashboard(p_days int default 30) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v json;
  tz constant text := 'Asia/Bangkok';
  d int := greatest(1, least(coalesce(p_days, 30), 366));
  v_today date := (now() at time zone tz)::date;
  cur_from timestamptz := ((v_today - (d - 1))::timestamp at time zone tz);
  prev_from timestamptz := ((v_today - (2 * d - 1))::timestamp at time zone tz);
begin
  if not public.is_admin() then raise exception 'admin only'; end if;

  with paid as (
    select o.*, (o.paid_at at time zone tz) as local_paid from public.orders o where o.status = 'paid' and o.paid_at is not null
  ),
  period as (
    select
      coalesce(sum(amount_thb) filter (where paid_at >= cur_from), 0) as rev,
      coalesce(sum(amount_thb) filter (where paid_at >= prev_from and paid_at < cur_from), 0) as rev_prev,
      count(*) filter (where paid_at >= cur_from) as orders,
      count(*) filter (where paid_at >= prev_from and paid_at < cur_from) as orders_prev,
      count(distinct user_id) filter (where paid_at >= cur_from) as buyers,
      count(distinct user_id) filter (where paid_at >= prev_from and paid_at < cur_from) as buyers_prev
    from paid
  )
  select json_build_object(
    'days', d,
    'generated_at', now(),
    'kpi', (select json_build_object(
        'revenue', p.rev, 'revenue_prev', p.rev_prev,
        'orders', p.orders, 'orders_prev', p.orders_prev,
        'aov', case when p.orders > 0 then round(p.rev::numeric / p.orders, 2) else 0 end,
        'aov_prev', case when p.orders_prev > 0 then round(p.rev_prev::numeric / p.orders_prev, 2) else 0 end,
        'buyers', p.buyers, 'buyers_prev', p.buyers_prev,
        'new_users', (select count(*) from public.profiles where created_at >= cur_from),
        'new_users_prev', (select count(*) from public.profiles where created_at >= prev_from and created_at < cur_from),
        'projects', (select count(*) from public.projects where created_at >= cur_from),
        'projects_prev', (select count(*) from public.projects where created_at >= prev_from and created_at < cur_from),
        'views', (select coalesce(sum(views), 0) from public.gift_links where created_at >= cur_from),
        'views_prev', (select coalesce(sum(views), 0) from public.gift_links where created_at >= prev_from and created_at < cur_from)
      ) from period p),
    'totals', json_build_object(
      'today', (select coalesce(sum(amount_thb), 0) from paid where local_paid::date = v_today),
      'today_orders', (select count(*) from paid where local_paid::date = v_today),
      'month', (select coalesce(sum(amount_thb), 0) from paid where date_trunc('month', local_paid) = date_trunc('month', now() at time zone tz)),
      'all_time', (select coalesce(sum(amount_thb), 0) from paid),
      'all_orders', (select count(*) from paid),
      'users', (select count(*) from public.profiles),
      'templates_live', (select count(*) from public.templates where status = 'published'),
      'awaiting', (select count(*) from public.orders where status = 'awaiting_review'),
      'links_active', (select count(*) from public.gift_links where is_active and (expires_at is null or expires_at > now())),
      'views_all', (select coalesce(sum(views), 0) from public.gift_links)
    ),
    'daily', (select coalesce(json_agg(x order by x.day), '[]'::json) from (
        select g::date as day,
               coalesce(sum(p.amount_thb), 0) as revenue,
               count(p.id) as orders
        from generate_series(v_today - (d - 1), v_today, interval '1 day') g
        left join paid p on p.local_paid::date = g::date
        group by g) x),
    'funnel', json_build_object(
      'created', (select count(*) from public.projects where created_at >= cur_from),
      'checkout', (select count(*) from public.orders where created_at >= cur_from),
      'slip', (select count(*) from public.orders where created_at >= cur_from and status in ('awaiting_review', 'paid', 'rejected', 'refunded')),
      'paid', (select count(*) from public.orders where created_at >= cur_from and status = 'paid')
    ),
    'status', (select coalesce(json_object_agg(status, n), '{}'::json) from (
        select status, count(*) as n from public.orders where created_at >= cur_from group by status) s),
    'by_plan', (select coalesce(json_agg(b order by b.amount desc), '[]'::json) from (
        select pl.name, pl.price_thb as price, count(*) as orders, sum(p.amount_thb) as amount
        from paid p join public.plans pl on pl.id = p.plan_id where p.paid_at >= cur_from group by pl.name, pl.price_thb) b),
    'top_templates', (select coalesce(json_agg(t), '[]'::json) from (
        select tp.name, count(*) as sold, sum(p.amount_thb) as amount
        from paid p join public.projects pr on pr.id = p.project_id join public.templates tp on tp.id = pr.template_id
        where p.paid_at >= cur_from group by tp.name order by sold desc, amount desc limit 6) t),
    'by_category', (select coalesce(json_agg(c), '[]'::json) from (
        select coalesce(ct.name_th, 'ไม่ระบุ') as name, count(*) as sold, sum(p.amount_thb) as amount
        from paid p join public.projects pr on pr.id = p.project_id join public.templates tp on tp.id = pr.template_id
        left join public.categories ct on ct.id = tp.category_id
        where p.paid_at >= cur_from group by 1 order by sold desc limit 6) c),
    'hours', (select coalesce(json_agg(h order by h.hour), '[]'::json) from (
        select gs as hour, count(p.id) as orders
        from generate_series(0, 23) gs
        left join paid p on extract(hour from p.local_paid) = gs and p.paid_at >= cur_from
        group by gs) h),
    'recent', (select coalesce(json_agg(r), '[]'::json) from (
        select o.id, o.created_at, o.amount_thb, o.status,
               coalesce(pf.display_name, pf.email, 'ลูกค้า') as customer,
               tp.name as template
        from public.orders o
        left join public.profiles pf on pf.id = o.user_id
        left join public.projects pr on pr.id = o.project_id
        left join public.templates tp on tp.id = pr.template_id
        order by o.created_at desc limit 8) r)
  ) into v;
  return v;
end $$;

revoke execute on function public.admin_dashboard(int) from public, anon;
grant execute on function public.admin_dashboard(int) to authenticated;
