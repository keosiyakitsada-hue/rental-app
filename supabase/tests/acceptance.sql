-- Synthetic fixtures, executed only in an isolated disposable database.
begin;
create function pg_temp.assert_true(v boolean,label text) returns void language plpgsql as $$begin if v is distinct from true then raise exception 'FAIL: %',label;end if;raise notice 'PASS: %',label;end$$;
create function pg_temp.expect_error(statement text,label text) returns void language plpgsql as $$declare failed boolean:=false;begin begin execute statement;exception when others then failed:=true;end;if not failed then raise exception 'FAIL (unexpected success): %',label;end if;raise notice 'PASS: %',label;end$$;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001','a@test.local',now()),
 ('00000000-0000-4000-8000-000000000002','b@test.local',now()),
 ('00000000-0000-4000-8000-000000000003','staff@test.local',now()),
 ('00000000-0000-4000-8000-000000000004','new@test.local',now()),
 ('00000000-0000-4000-8000-000000000005','tenant@test.local',now()),
 ('00000000-0000-4000-8000-000000000006','manager@test.local',now()),
 ('00000000-0000-4000-8000-000000000007','admin@test.local',now()),
 ('00000000-0000-4000-8000-000000000008','unverified@test.local',null);
insert into public.plans(id,code,name,max_rooms,price_lak) values('01000000-0000-4000-8000-000000000001','basic','Test basic',10,100000);
insert into public.organizations(id,name,created_by) values
 ('10000000-0000-4000-8000-000000000001','Test A','00000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002','Test B','00000000-0000-4000-8000-000000000002');
insert into public.org_members(org_id,user_id,role) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','owner'),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','owner'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','staff');
insert into public.subscriptions(org_id,plan_id,status,trial_ends_at) select id,'01000000-0000-4000-8000-000000000001','trial',now()+interval '14 days' from public.organizations;
insert into public.properties(id,org_id,name) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Property A'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Property B');
insert into public.rooms(id,org_id,property_id,room_no,rent_lak) values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','A101',1000000),
 ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','B101',1000000);
insert into public.tenants(id,org_id,room_id,name) values
 ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Tenant A'),
 ('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Tenant B');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select pg_temp.assert_true((select count(*) from public.rooms)=1,'A sees only A rooms without client filters');
select pg_temp.expect_error('truncate public.organizations','TRUNCATE privilege removed');
select pg_temp.expect_error($q$insert into public.rooms(org_id,property_id,room_no) values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','bad')$q$,'room cannot reference foreign property');
select pg_temp.expect_error($q$update public.rooms set org_id='10000000-0000-4000-8000-000000000002' where id='30000000-0000-4000-8000-000000000001'$q$,'organization cannot be reassigned');
select pg_temp.expect_error($q$insert into public.tenants(org_id,room_id,name) values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','bad')$q$,'cross org tenant insert denied');
select pg_temp.expect_error($q$insert into public.invoices(org_id,room_id,month,total_lak) values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2026-11-01',1)$q$,'direct billing write denied');
select public.generate_invoice('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','2026-11-01',10,20,100,110) as invoice_a \gset
select pg_temp.assert_true((select total_lak=1065000 from public.invoices where id=:'invoice_a'),'invoice totals calculated using property rates');
select pg_temp.expect_error($q$select public.generate_invoice('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','2026-12-01',20,25,110,120)$q$,'invoice tenant must match room');
select pg_temp.expect_error($q$select public.generate_invoice('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','2026-12-01',19,25,110,120)$q$,'stale previous meter rejected');
select public.record_payment('10000000-0000-4000-8000-000000000001',:'invoice_a',65000,'cash','test','50000000-0000-4000-8000-000000000001') as payment_a \gset
select pg_temp.assert_true((select status='unpaid' from public.invoices where id=:'invoice_a'),'partial payment leaves invoice outstanding');
select pg_temp.assert_true(public.record_payment('10000000-0000-4000-8000-000000000001',:'invoice_a',65000,'cash','test','50000000-0000-4000-8000-000000000001')=:'payment_a','payment retry is idempotent');
select pg_temp.expect_error(format('select public.record_payment(%L,%L,1000001,%L,%L,%L)','10000000-0000-4000-8000-000000000001',:'invoice_a','cash','','50000000-0000-4000-8000-000000000002'),'overpayment rejected');
select public.record_payment('10000000-0000-4000-8000-000000000001',:'invoice_a',1000000,'transfer','test2','50000000-0000-4000-8000-000000000002');
select pg_temp.assert_true((select status='paid' and paid_at is not null from public.invoices where id=:'invoice_a'),'full payment closes invoice');
select pg_temp.assert_true((select count(*) from public.payments)=2,'two immutable payment receipts');
select pg_temp.expect_error($q$update public.payments set amount_lak=1$q$,'payment receipt cannot be edited directly');
select public.create_invitation('10000000-0000-4000-8000-000000000001','tenant@test.local','tenant','40000000-0000-4000-8000-000000000001') as tenant_token \gset
select public.create_invitation('10000000-0000-4000-8000-000000000001','manager@test.local','manager',null) as manager_token \gset
select public.create_invitation('10000000-0000-4000-8000-000000000001','unverified@test.local','staff',null) as unverified_token \gset
insert into public.maintenance(org_id,property_id,title) values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Test repair');
select pg_temp.assert_true((select count(*) from public.notifications)=1,'maintenance creates owner notification');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
select pg_temp.assert_true(not public.subscription_active('10000000-0000-4000-8000-000000000001'),'B cannot probe A subscription');
select pg_temp.assert_true(public.subscription_active('10000000-0000-4000-8000-000000000002'),'B can check own subscription');
select pg_temp.assert_true((select count(*) from public.invoices)=0,'B cannot read A invoice');
select pg_temp.assert_true((select count(*) from public.payments)=0,'B cannot read A receipts');
select pg_temp.expect_error(format('select public.record_payment(%L,%L,1,%L,%L,%L)','10000000-0000-4000-8000-000000000001',:'invoice_a','cash','','50000000-0000-4000-8000-000000000003'),'B cannot pay A invoice');
select pg_temp.expect_error(format('select public.accept_invitation(%L)',:'tenant_token'),'wrong email cannot accept invitation');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
select pg_temp.assert_true((select count(*) from public.rooms)=1,'staff can read own rooms');
select pg_temp.assert_true((select count(*) from public.tenants)=0,'staff cannot read tenant PII');
select pg_temp.expect_error($q$insert into public.properties(org_id,name) values('10000000-0000-4000-8000-000000000001','staff write')$q$,'staff cannot create properties');
select pg_temp.expect_error($q$select public.create_invitation('10000000-0000-4000-8000-000000000001','bad@test.local','manager',null)$q$,'staff cannot invite manager');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
select public.accept_invitation(:'tenant_token');
select pg_temp.assert_true((select count(*) from public.invoices)=1,'invited tenant can read own invoice');
select pg_temp.assert_true((select count(*) from public.payments)=2,'tenant can read own receipts');
select pg_temp.assert_true((select count(*) from public.tenants)=1,'tenant cannot read other tenants');
select pg_temp.assert_true((select count(*) from public.rooms)=1,'tenant cannot read other rooms');
select pg_temp.expect_error(format('select public.accept_invitation(%L)',:'tenant_token'),'invitation cannot be replayed');
select pg_temp.expect_error($q$select public.generate_invoice('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','2026-12-01',20,25,110,120)$q$,'tenant cannot generate invoice');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000008',false);
select pg_temp.expect_error(format('select public.accept_invitation(%L)',:'unverified_token'),'unverified email cannot accept');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000006',false);
select public.accept_invitation(:'manager_token');
select pg_temp.assert_true((select role='manager' from public.org_members where user_id=auth.uid()),'manager invitation grants correct role');
select pg_temp.expect_error($q$select public.create_invitation('10000000-0000-4000-8000-000000000001','bad@test.local','owner',null)$q$,'manager cannot invite owner');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
select public.complete_onboarding('{"terms_accepted":true,"full_name":"Test new owner","phone":"02055555555","property_name":"Test onboarding","country":"Laos","province":"Vientiane","district":"Test","property_type":"dormitory","property_status":"operating","planned_rooms":5}');
select pg_temp.assert_true((select count(*) from public.properties)=1,'onboarding creates property atomically');
select pg_temp.assert_true((select status='trial' and trial_ends_at>now()+interval '13 days' from public.subscriptions),'eligible owner receives 14-day trial');
select public.create_organization('Second test organization') as second_org \gset
select pg_temp.assert_true((select status='past_due' from public.subscriptions where org_id=:'second_org'),'additional organization does not restart trial');
-- New operations must use matching property/room/tenant scopes.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select pg_temp.expect_error($q$insert into public.contracts(org_id,tenant_id,room_id,start_date,rent_lak) values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','2026-11-01',100)$q$,'contract cannot reference foreign tenant');
select pg_temp.expect_error($q$insert into public.deposits(org_id,tenant_id,amount_lak) values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002',100)$q$,'deposit cannot reference foreign tenant');
select pg_temp.expect_error($q$insert into public.expenses(org_id,property_id,title,category,amount_lak) values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','bad','test',100)$q$,'expense cannot reference foreign property');
insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Test guest','2027-03-01','2027-03-10');
select pg_temp.expect_error($q$insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Overlap','2027-03-05','2027-03-12')$q$,'overlapping reservations rejected');
insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Adjacent','2027-03-10','2027-03-12');
select pg_temp.assert_true((select count(*) from public.reservations)=2,'adjacent reservations permitted');
select pg_temp.expect_error($q$update public.rooms set status='vacant' where id='30000000-0000-4000-8000-000000000001'$q$,'room occupancy cannot diverge from tenant records');
select pg_temp.expect_error($q$insert into public.payment_submissions(org_id,plan_id,amount_lak,slip_path) values('10000000-0000-4000-8000-000000000001','01000000-0000-4000-8000-000000000001',1,'10000000-0000-4000-8000-000000000001/test.png')$q$,'subscription price cannot be forged');
insert into public.payment_submissions(org_id,plan_id,amount_lak,slip_path) values('10000000-0000-4000-8000-000000000001','01000000-0000-4000-8000-000000000001',100000,'10000000-0000-4000-8000-000000000001/test.png') returning id as submission_id \gset
select pg_temp.expect_error(format('select public.approve_payment(%L)',:'submission_id'),'owner cannot approve own subscription');
select pg_temp.expect_error($q$insert into public.payment_submissions(org_id,plan_id,amount_lak,slip_path) values('10000000-0000-4000-8000-000000000001','01000000-0000-4000-8000-000000000001',100000,'10000000-0000-4000-8000-000000000001/test.png')$q$,'same slip cannot be submitted twice');
insert into public.payment_submissions(org_id,plan_id,amount_lak,slip_path) values('10000000-0000-4000-8000-000000000001','01000000-0000-4000-8000-000000000001',100000,'10000000-0000-4000-8000-000000000001/reject.png') returning id as reject_id \gset
reset role;
insert into public.platform_admins(user_id) values('00000000-0000-4000-8000-000000000007');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000007',false);
select public.reject_payment(:'reject_id','Test rejection');
select pg_temp.assert_true((select status='rejected' and note='Test rejection' from public.payment_submissions where id=:'reject_id'),'admin rejection preserved');
select public.approve_payment(:'submission_id');
select pg_temp.assert_true((select status='approved' from public.payment_submissions where id=:'submission_id'),'admin approval preserved');
select pg_temp.assert_true((select status='active' and current_period_end>now()+interval '29 days' from public.subscriptions where org_id='10000000-0000-4000-8000-000000000001'),'approval extends subscription transactionally');
select pg_temp.expect_error(format('select public.approve_payment(%L)',:'submission_id'),'approval cannot be replayed');
reset role;
-- Force an invoice conflict after the meter insert to prove transaction rollback.
insert into public.invoices(org_id,room_id,tenant_id,month,total_lak) values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','2026-12-01',0);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select pg_temp.expect_error($q$select public.generate_invoice('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','2026-12-01',20,25,110,120)$q$,'duplicate invoice rejects entire transaction');
select pg_temp.assert_true(not exists(select 1 from public.meter_readings where month='2026-12-01'),'failed invoice leaves no orphan meter reading');
-- Membership revocation takes effect without waiting for JWT expiry.
select pg_temp.assert_true((select count(*) from public.list_staff('10000000-0000-4000-8000-000000000001'))=3,'owner can list only scoped staff');
select public.manage_member('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003',null);
select pg_temp.expect_error($q$select public.manage_member('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',null)$q$,'owner cannot remove the owner');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
select pg_temp.assert_true((select count(*) from public.rooms)=0,'revoked staff immediately lose room access');
select pg_temp.expect_error($q$select * from public.list_staff('10000000-0000-4000-8000-000000000001')$q$,'revoked staff cannot read staff directory');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
update public.tenants set active=false,end_date=current_date where id='40000000-0000-4000-8000-000000000001';
select pg_temp.assert_true((select status='vacant' from public.rooms where id='30000000-0000-4000-8000-000000000001'),'ending tenancy updates room occupancy');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
select pg_temp.assert_true((select count(*) from public.invoices)=0,'ended tenancy loses portal data access');
reset role;
update public.subscriptions set status='trial',trial_ends_at=now()-interval '1 day' where org_id='10000000-0000-4000-8000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select pg_temp.expect_error($q$insert into public.rooms(org_id,property_id,room_no) values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','A102')$q$,'expired subscription blocks room creation');
select pg_temp.assert_true((select count(*) from public.rooms)=1,'expired subscription preserves read access');
reset role;
select pg_temp.assert_true(not exists(select 1 from pg_tables where schemaname='public' and not rowsecurity),'every exposed business table has RLS');
select pg_temp.assert_true(not exists(select 1 from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')),'dangerous non-row privileges removed');
set role anon;
select set_config('request.jwt.claim.sub','',false);
select pg_temp.expect_error($q$select public.create_organization('anonymous')$q$,'anonymous cannot create organization');
select pg_temp.expect_error($q$select public.subscription_active('10000000-0000-4000-8000-000000000001')$q$,'anonymous cannot enumerate subscription');
reset role;
rollback;
