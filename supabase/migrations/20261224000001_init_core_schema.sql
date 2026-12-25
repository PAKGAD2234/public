create extension if not exists pgcrypto with schema extensions;

-- ===== Users & admins =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text,
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.admins where user_id = (select auth.uid()));
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name, phone)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          new.phone)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ===== Catalog =====
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_th text not null,
  name_en text,
  icon text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  price_thb int not null check (price_thb >= 0),
  max_images int not null default 3,
  max_pages int not null default 1,
  allow_music boolean not null default false,
  allow_video boolean not null default false,
  allow_secret_code boolean not null default false,
  link_days int not null default 365,
  features jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  category_id uuid references public.categories(id) on delete set null,
  plan_id uuid not null references public.plans(id),
  layout text not null default 'envelope' check (layout in ('envelope','story')),
  cover_url text,
  preview_video_url text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order int not null default 0,
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates(id) on delete cascade,
  version int not null,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (template_id, version)
);

alter table public.templates
  add constraint templates_current_version_fk
  foreign key (current_version_id) references public.template_versions(id) on delete set null;

create table public.music (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text,
  file_url text not null,
  cover_url text,
  license_note text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ===== Customer work =====
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  template_id uuid not null references public.templates(id),
  template_version_id uuid references public.template_versions(id),
  plan_id uuid references public.plans(id),
  title text,
  content jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','pending_payment','paid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.projects(user_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  amount_thb int not null,
  status text not null default 'pending' check (status in ('pending','awaiting_review','paid','rejected','refunded')),
  slip_path text,
  reference text,
  note text,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on public.orders(user_id);
create index on public.orders(status);

create table public.gift_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  token text not null unique,
  content_snapshot jsonb not null,
  secret_code text,
  views int not null default 0,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.activity_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);

-- ===== updated_at =====
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger trg_projects_touch before update on public.projects for each row execute function public.touch_updated_at();
create trigger trg_templates_touch before update on public.templates for each row execute function public.touch_updated_at();

-- ===== Project guard: users can only edit their own drafts, inside plan limits =====
create or replace function public.guard_project() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans;
  v_tpl public.templates;
  v_bypass boolean := coalesce(current_setting('app.bypass_guard', true), '') = 'on';
begin
  if v_bypass or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select * into v_tpl from public.templates where id = new.template_id and status = 'published';
    if v_tpl.id is null then raise exception 'template not available'; end if;
    new.user_id := auth.uid();
    new.status := 'draft';
    new.plan_id := v_tpl.plan_id;
    new.template_version_id := v_tpl.current_version_id;
  else
    if old.status <> 'draft' then raise exception 'project is locked after checkout'; end if;
    new.user_id := old.user_id;
    new.status := old.status;
    new.template_id := old.template_id;
    new.template_version_id := old.template_version_id;
    new.plan_id := old.plan_id;
  end if;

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

create trigger trg_projects_guard before insert or update on public.projects
for each row execute function public.guard_project();

-- ===== RLS =====
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.plans enable row level security;
alter table public.templates enable row level security;
alter table public.template_versions enable row level security;
alter table public.music enable row level security;
alter table public.settings enable row level security;
alter table public.projects enable row level security;
alter table public.orders enable row level security;
alter table public.gift_links enable row level security;
alter table public.activity_log enable row level security;

create policy "profiles self read" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles self update" on public.profiles for update to authenticated using (id = (select auth.uid()) or (select public.is_admin())) with check (id = (select auth.uid()) or (select public.is_admin()));

create policy "admins read self" on public.admins for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "categories public read" on public.categories for select using (is_active or (select public.is_admin()));
create policy "categories admin write" on public.categories for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "plans public read" on public.plans for select using (is_active or (select public.is_admin()));
create policy "plans admin write" on public.plans for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "templates public read" on public.templates for select using (status = 'published' or (select public.is_admin()));
create policy "templates admin write" on public.templates for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "versions public read" on public.template_versions for select using (
  exists (select 1 from public.templates t where t.id = template_id and t.status = 'published')
  or (select public.is_admin()));
create policy "versions admin write" on public.template_versions for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "music public read" on public.music for select using (is_active or (select public.is_admin()));
create policy "music admin write" on public.music for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "settings public read" on public.settings for select using (true);
create policy "settings admin write" on public.settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "projects own read" on public.projects for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "projects own insert" on public.projects for insert to authenticated with check (user_id = (select auth.uid()));
create policy "projects own update" on public.projects for update to authenticated using (user_id = (select auth.uid()) or (select public.is_admin())) with check (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "projects own delete draft" on public.projects for delete to authenticated using ((user_id = (select auth.uid()) and status = 'draft') or (select public.is_admin()));

create policy "orders own read" on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "orders admin update" on public.orders for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "gift own read" on public.gift_links for select to authenticated using (
  exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid()))
  or (select public.is_admin()));
create policy "gift admin update" on public.gift_links for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "log admin read" on public.activity_log for select to authenticated using ((select public.is_admin()));
