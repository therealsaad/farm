-- New inventory and reservation tables; legacy bookings remain intact.
begin;
create extension if not exists btree_gist;
create table public.ff_properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(name) between 1 and 200),
  city text not null,
  max_guests integer not null check (max_guests between 1 and 1000),
  hourly_rate_paise integer not null check (hourly_rate_paise between 1 and 100000000),
  status text not null default 'draft' check (status in ('draft','published','suspended')),
  created_at timestamptz not null default now()
);
create table public.ff_reservations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.ff_properties(id) on delete restrict,
  guest_id uuid not null references auth.users(id) on delete restrict,
  request_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  guests integer not null check (guests between 1 and 1000),
  quoted_paise bigint not null check (quoted_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'held' check (status in ('held','confirmed','expired','cancelled')),
  hold_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (guest_id,request_id),
  exclude using gist (property_id with =, tstzrange(starts_at,ends_at,'[)') with &&)
    where (status in ('held','confirmed'))
);
create index ff_reservations_guest on public.ff_reservations(guest_id,created_at desc);
create index ff_reservations_expiry on public.ff_reservations(property_id,hold_expires_at) where status = 'held';

alter table public.ff_properties enable row level security;
alter table public.ff_reservations enable row level security;
revoke all on public.ff_properties,public.ff_reservations from public,anon,authenticated;
grant select (id,slug,name,city,max_guests,hourly_rate_paise,status) on public.ff_properties to anon,authenticated;
grant select on public.ff_reservations to authenticated;
create policy ff_public_inventory on public.ff_properties for select to anon,authenticated using (status = 'published');
create policy ff_guest_reservations on public.ff_reservations for select to authenticated using (guest_id = (select auth.uid()));

-- Only server roles may publish inventory or confirm a reservation after payment.
-- Client receives an unpaid hold, never a confirmed booking. No client price input.
create function public.ff_hold_reservation(
  p_property_id uuid, p_starts_at timestamptz, p_ends_at timestamptz,
  p_guests integer, p_request_id uuid
) returns public.ff_reservations
language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_guest uuid := auth.uid();
  v_property public.ff_properties%rowtype;
  v_existing public.ff_reservations%rowtype;
  v_hours numeric;
  v_now timestamptz;
  v_result public.ff_reservations%rowtype;
begin
  if v_guest is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_property_id is null or p_starts_at is null or p_ends_at is null or p_guests is null or p_request_id is null then
    raise exception 'Required reservation fields missing' using errcode = '22023';
  end if;
  -- Serialize requests for the same guest and inventory for each property.
  perform pg_advisory_xact_lock(hashtextextended(v_guest::text,0));
  select * into v_existing from public.ff_reservations
    where guest_id = v_guest and request_id = p_request_id;
  if found then
    if (v_existing.property_id,v_existing.starts_at,v_existing.ends_at,v_existing.guests)
       is distinct from (p_property_id,p_starts_at,p_ends_at,p_guests) then
      raise exception 'Request ID already used for different reservation' using errcode = '22023';
    end if;
    if v_existing.status = 'held' and v_existing.hold_expires_at <= clock_timestamp() then
      update public.ff_reservations set status='expired' where id=v_existing.id and status='held'
      returning * into v_result;
      if found then return v_result; end if;
      select * into v_existing from public.ff_reservations where id=v_existing.id;
    end if;
    return v_existing;
  end if;
  select * into v_property from public.ff_properties where id = p_property_id for update;
  if not found or v_property.status <> 'published' then raise exception 'Property unavailable' using errcode='22023'; end if;
  v_now := clock_timestamp();
  v_hours := extract(epoch from (p_ends_at - p_starts_at))/3600;
  if p_starts_at < v_now or p_starts_at > v_now + interval '365 days'
     or v_hours not in (4,6,8,12,24) or p_guests < 1 or p_guests > v_property.max_guests then
    raise exception 'Invalid time slot or guest count' using errcode='22023';
  end if;
  update public.ff_reservations set status='expired'
    where property_id=p_property_id and status='held' and hold_expires_at <= v_now;
  if (select count(*) from public.ff_reservations where guest_id=v_guest and status='held' and hold_expires_at > v_now) >= 3 then
    raise exception 'Too many active holds' using errcode='22023';
  end if;
  insert into public.ff_reservations(property_id,guest_id,request_id,starts_at,ends_at,guests,quoted_paise,hold_expires_at)
    values(p_property_id,v_guest,p_request_id,p_starts_at,p_ends_at,p_guests,
      v_property.hourly_rate_paise::bigint * v_hours::bigint, least(v_now+interval '10 minutes',p_starts_at))
    returning * into v_result;
  return v_result;
exception when exclusion_violation then
  raise exception 'Requested slot is unavailable' using errcode='23P01';
end;
$$;
revoke all on function public.ff_hold_reservation(uuid,timestamptz,timestamptz,integer,uuid) from public,anon,authenticated;
grant execute on function public.ff_hold_reservation(uuid,timestamptz,timestamptz,integer,uuid) to authenticated;
commit;
