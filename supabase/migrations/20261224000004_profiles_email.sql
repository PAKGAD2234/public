alter table public.profiles add column if not exists email text;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name, phone, email)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          new.phone, new.email)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- users may edit only their display name / phone, never status or email
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_admin() then return new; end if;
  new.status := old.status; new.email := old.email; new.id := old.id; new.created_at := old.created_at;
  return new;
end $$;
revoke execute on function public.guard_profile() from public, anon, authenticated;
create trigger trg_profiles_guard before update on public.profiles for each row execute function public.guard_profile();
