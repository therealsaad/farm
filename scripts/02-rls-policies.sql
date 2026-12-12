-- Supabase migration: restrict legacy data until the new booking engine is adopted.
-- Review existing schema and role assignments in staging first.
begin;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
-- Remove historical permissive and recursive policies on these two tables.
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in ('profiles','bookings')
  loop
    execute format('drop policy %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  end loop;
end $$;
revoke all on public.profiles, public.bookings from public, anon, authenticated;
revoke update (id,email,role) on public.profiles from public,anon,authenticated;
grant select on public.profiles, public.bookings to authenticated;
grant update (name,phone,avatar) on public.profiles to authenticated;
create policy profile_read_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profile_update_self on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy legacy_booking_read_self on public.bookings for select to authenticated using (user_id = (select auth.uid()));
-- No browser booking mutations or owner-wide reads until trusted inventory exists.
create or replace function public.ff_create_profile()
returns trigger language plpgsql security definer set search_path = pg_catalog
as $$
begin
  if new.email is null then return new; end if;
  insert into public.profiles(id,name,email,role)
  values(new.id,coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(new.email,'@',1),'Guest'),new.email,'user')
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.ff_create_profile() from public, anon, authenticated;
drop trigger if exists ff_create_profile on auth.users;
create trigger ff_create_profile after insert on auth.users for each row execute function public.ff_create_profile();
-- Existing email accounts only; role field is legacy, not a source of authority.
insert into public.profiles(id,name,email,role)
select id,coalesce(nullif(raw_user_meta_data->>'name',''),split_part(email,'@',1),'Guest'),email,'user'
from auth.users where email is not null
on conflict (id) do nothing;
commit;
