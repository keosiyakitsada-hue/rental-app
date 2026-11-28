-- Verify the additive phase preserves the original frontend's billing calls.
begin;
insert into auth.users(id,email,email_confirmed_at) values('99000000-0000-4000-8000-000000000001','legacy@test.local',now());
insert into public.plans(id,code,name,max_rooms,price_lak) values('99000000-0000-4000-8000-000000000002','basic','Test compatibility',10,100000);
set role authenticated;
select set_config('request.jwt.claim.sub','99000000-0000-4000-8000-000000000001',true);
select public.create_organization('HOMORA compatibility test') as org \gset
insert into public.properties(org_id,name) values(:'org','Test property') returning id as property \gset
insert into public.rooms(org_id,property_id,room_no,rent_lak) values(:'org',:'property','101',100) returning id as room \gset
insert into public.tenants(org_id,room_id,name) values(:'org',:'room','Test tenant') returning id as tenant \gset
insert into public.meter_readings(org_id,room_id,month,water_prev,water_curr,elec_prev,elec_curr) values(:'org',:'room','2026-11-01',0,0,0,0);
insert into public.invoices(org_id,room_id,tenant_id,month,rent_lak,total_lak) values(:'org',:'room',:'tenant','2026-11-01',100,100) returning id as invoice \gset
update public.invoices set status='paid',paid_at=now() where id=:'invoice';
do $$ begin
 if (select count(*) from public.invoices where status='paid')<>1 then raise exception 'legacy billing regression';end if;
 raise notice 'PASS: additive migration preserves legacy billing';
end $$;
rollback;
