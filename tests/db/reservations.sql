-- Run only against disposable CI database after scripts 01, 02 and 04.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('10000000-0000-0000-0000-000000000001','guest1@example.invalid','{"name":"Guest One","role":"superadmin"}'),
 ('10000000-0000-0000-0000-000000000002','guest2@example.invalid','{"name":"Guest Two"}'),
 ('10000000-0000-0000-0000-000000000003','owner@example.invalid','{}');
insert into public.ff_properties(id,owner_id,slug,name,city,max_guests,hourly_rate_paise,status)
 values('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','test-villa','Test Villa','Test',10,200000,'published');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $
declare r public.ff_reservations; repeated public.ff_reservations;
  s timestamptz := date_trunc('hour',now())+interval '2 days';
begin
  if (select role from public.profiles where id=auth.uid()) <> 'user' then raise exception 'unsafe initial role'; end if;
  if (select count(*) from public.profiles) <> 1 then raise exception 'profile isolation failed'; end if;
  begin
    update public.profiles set role='superadmin' where id=auth.uid();
    raise exception 'role update unexpectedly permitted';
  exception when insufficient_privilege then null; end;
  update public.profiles set name='Updated Guest' where id=auth.uid();
  r := public.ff_hold_reservation('20000000-0000-0000-0000-000000000001',s,s+interval '4 hours',5,'30000000-0000-0000-0000-000000000001');
  if r.status <> 'held' or r.quoted_paise <> 800000 or r.guest_id <> auth.uid() then raise exception 'incorrect hold or quote'; end if;
  repeated := public.ff_hold_reservation(r.property_id,s,s+interval '4 hours',5,r.request_id);
  if repeated.id <> r.id then raise exception 'idempotency failed'; end if;
  begin
    perform public.ff_hold_reservation(r.property_id,s,s+interval '4 hours',6,r.request_id);
    raise exception 'mismatched idempotency request accepted';
  exception when invalid_parameter_value then null; end;
  begin
    update public.ff_reservations set status='confirmed' where id=r.id;
    raise exception 'direct confirmation unexpectedly permitted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.ff_hold_reservation(r.property_id,s,s+interval '4 hours',11,'30000000-0000-0000-0000-000000000004');
    raise exception 'capacity limit failed';
  exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
do $
declare s timestamptz := date_trunc('hour',now())+interval '2 days';
  p uuid := '20000000-0000-0000-0000-000000000001';
begin
  if (select count(*) from public.ff_reservations) <> 0 then raise exception 'reservation isolation failed'; end if;
  begin
    perform public.ff_hold_reservation(p,s+interval '1 hour',s+interval '5 hours',2,'30000000-0000-0000-0000-000000000002');
    raise exception 'overlapping hold accepted';
  exception when exclusion_violation then null; end;
  perform public.ff_hold_reservation(p,s+interval '4 hours',s+interval '8 hours',2,'30000000-0000-0000-0000-000000000003');
end $$;
reset role;
update public.ff_reservations set hold_expires_at=now()-interval '1 minute' where request_id='30000000-0000-0000-0000-000000000001';
set local role authenticated;
do $
declare s timestamptz := date_trunc('hour',now())+interval '2 days';
  r public.ff_reservations;
begin
  r := public.ff_hold_reservation('20000000-0000-0000-0000-000000000001',s,s+interval '4 hours',2,'30000000-0000-0000-0000-000000000005');
  if r.status <> 'held' then raise exception 'expired hold not reusable'; end if;
end $$;
rollback;
