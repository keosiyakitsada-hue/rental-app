-- HOMORA production SQL audit, 2026-12-01.
-- Requires an authorized administrative session. Every synthetic fixture and
-- case mutation is rolled back inside the DO block before results are returned.
-- Do not remove the PZ999 exception boundary. Does not test Auth/Storage HTTP,
-- email delivery, browser interaction, concurrency, load or backup restore.
-- Expected final report: 93 passed checks, fixtures_rolled_back=true.
do $audit$
declare
 v_a uuid:=gen_random_uuid();v_b uuid:=gen_random_uuid();v_staff uuid:=gen_random_uuid();v_manager uuid:=gen_random_uuid();v_guest uuid:=gen_random_uuid();v_tuser uuid:=gen_random_uuid();
 v_orgA uuid;v_orgB uuid;v_orgC uuid;v_propA uuid;v_propB uuid;v_roomA uuid;v_roomB uuid;v_tenantA uuid;v_tenantB uuid;v_invA uuid;v_invB uuid;v_token text;
 v_request uuid:=gen_random_uuid();v_request2 uuid:=gen_random_uuid();v_details jsonb;
 v_report jsonb:='[]'::jsonb;v_cases jsonb;v_case jsonb;v_actual text;v_error text;v_state text;v_pass boolean;v_restored boolean;
begin
 begin
  insert into auth.users(id,email,email_confirmed_at,role,aud) values
   (v_a,'qa-a-'||v_a||'@homora.invalid',now(),'authenticated','authenticated'),
   (v_b,'qa-b-'||v_b||'@homora.invalid',now(),'authenticated','authenticated'),
   (v_staff,'qa-staff-'||v_staff||'@homora.invalid',now(),'authenticated','authenticated'),
   (v_manager,'qa-manager-'||v_manager||'@homora.invalid',now(),'authenticated','authenticated'),
   (v_guest,'qa-guest-'||v_guest||'@homora.invalid',now(),'authenticated','authenticated'),
   (v_tuser,'qa-tenant-'||v_tuser||'@homora.invalid',now(),'authenticated','authenticated');
  v_details:='{"full_name":"Rollback QA owner","phone":"02000000000","property_name":"ROLLBACK-ONLY HOMORA QA","country":"Laos","province":"QA","district":"QA","property_type":"dormitory","property_status":"operating","planned_rooms":2,"terms_accepted":true}'::jsonb;
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claim.sub',v_a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_a,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
  v_orgA:=public.complete_onboarding(v_details);
  select id into strict v_propA from public.properties where org_id=v_orgA;
  insert into public.rooms(org_id,property_id,room_no,rent_lak) values(v_orgA,v_propA,'QA-A101',1000000) returning id into v_roomA;
  insert into public.tenants(org_id,room_id,name,start_date) values(v_orgA,v_roomA,'Rollback QA tenant A','2026-01-01') returning id into v_tenantA;
  v_invA:=public.generate_invoice(v_orgA,v_roomA,v_tenantA,'2026-12-01',0,10,0,10);
  v_token:=public.create_invitation(v_orgA,'qa-tenant-'||v_tuser||'@homora.invalid','tenant',v_tenantA);
  perform set_config('request.jwt.claim.sub',v_b::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_b,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
  v_orgB:=public.complete_onboarding(v_details||'{"property_name":"ROLLBACK-ONLY HOMORA QA B"}'::jsonb);
  select id into strict v_propB from public.properties where org_id=v_orgB;
  insert into public.rooms(org_id,property_id,room_no,rent_lak) values(v_orgB,v_propB,'QA-B101',2000000) returning id into v_roomB;
  insert into public.tenants(org_id,room_id,name,start_date) values(v_orgB,v_roomB,'Rollback QA tenant B','2026-01-01') returning id into v_tenantB;
  v_invB:=public.generate_invoice(v_orgB,v_roomB,v_tenantB,'2026-12-01',0,10,0,10);
  perform set_config('role','postgres',true);
  insert into public.org_members(org_id,user_id,role) values(v_orgA,v_staff,'staff'),(v_orgA,v_manager,'manager');
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claim.sub',v_a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_a,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','A sees own room','sql',format('select (count(*)=1)::text from public.rooms where id=%L',v_roomA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','A cannot read B room','sql',format('select (count(*)=0)::text from public.rooms where id=%L',v_roomB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','A cannot read B tenant','sql',format('select (count(*)=0)::text from public.tenants where id=%L',v_tenantB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','A cannot read B invoice','sql',format('select (count(*)=0)::text from public.invoices where id=%L',v_invB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','A cannot read B subscription','sql',format('select (count(*)=0)::text from public.subscriptions where org_id=%L',v_orgB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','A cannot query another org subscription state','sql',format('select (public.subscription_active(%L)=false)::text',v_orgB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','A cannot insert room into B','sql',format('insert into public.rooms(org_id,property_id,room_no,rent_lak) values(%L,%L,''cross-org'',1) returning ''true''::text',v_orgB,v_propB),'expected','true','error','property does not belong','rollback',false),
jsonb_build_object('name','A cannot link B property to A room','sql',format('insert into public.rooms(org_id,property_id,room_no,rent_lak) values(%L,%L,''bad-link'',1) returning ''true''::text',v_orgA,v_propB),'expected','true','error','property does not belong','rollback',false),
jsonb_build_object('name','A cannot move own room to B','sql',format('update public.rooms set org_id=%L where id=%L returning ''true''::text',v_orgB,v_roomA),'expected','true','error','organization is immutable','rollback',false),
jsonb_build_object('name','Invoice arithmetic exact 1065000','sql',format('select (total_lak=1065000 and rent_lak=1000000 and water_lak=50000 and elec_lak=15000)::text from public.invoices where id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Reject non-first-day invoice month','sql',format('select public.generate_invoice(%L,%L,%L,''2026-12-15'',0,1,0,1)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','invalid meter','rollback',false),
jsonb_build_object('name','Reject decreasing meter reading','sql',format('select public.generate_invoice(%L,%L,%L,''2027-01-01'',10,9,10,11)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','invalid meter','rollback',false),
jsonb_build_object('name','Duplicate invoice rejected atomically','sql',format('select public.generate_invoice(%L,%L,%L,''2026-12-01'',0,10,0,10)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','23505','rollback',false),
jsonb_build_object('name','Only one reading after duplicate request','sql',format('select (count(*)=1)::text from public.meter_readings where room_id=%L',v_roomA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Wrong previous reading rejected','sql',format('select public.generate_invoice(%L,%L,%L,''2027-01-01'',9,11,10,11)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','previous readings have changed','rollback',false),
jsonb_build_object('name','Cross-org invoice RPC rejected','sql',format('select public.generate_invoice(%L,%L,%L,''2026-12-01'',0,1,0,1)::text',v_orgB,v_roomB,v_tenantB),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Record partial receipt','sql',format('select (public.record_payment(%L,%L,500000,''cash'',''audit'',%L) is not null)::text',v_orgA,v_invA,v_request),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Partial payment leaves invoice unpaid','sql',format('select (status=''unpaid'' and total_lak-(select sum(amount_lak) from public.payments where invoice_id=%L)=565000)::text from public.invoices where id=%L',v_invA,v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Same request is idempotent','sql',format('select (public.record_payment(%L,%L,500000,''cash'',''audit'',%L) is not null)::text',v_orgA,v_invA,v_request),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Retry did not duplicate receipt','sql',format('select (count(*)=1)::text from public.payments where invoice_id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Conflicting retry rejected','sql',format('select public.record_payment(%L,%L,499999,''cash'',''audit'',%L)::text',v_orgA,v_invA,v_request),'expected','true','error','request already used','rollback',false),
jsonb_build_object('name','Overpayment rejected','sql',format('select public.record_payment(%L,%L,565001,''cash'',''audit'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','exceeds balance','rollback',false),
jsonb_build_object('name','Zero payment rejected','sql',format('select public.record_payment(%L,%L,0,''cash'',''audit'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','invalid payment','rollback',false),
jsonb_build_object('name','Invalid payment method rejected','sql',format('select public.record_payment(%L,%L,1,''other'',''audit'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','invalid payment','rollback',false),
jsonb_build_object('name','Missing idempotency key rejected','sql',format('select public.record_payment(%L,%L,1,''cash'',''audit'',null)::text',v_orgA,v_invA),'expected','true','error','invalid payment','rollback',false),
jsonb_build_object('name','Direct invoice tampering denied','sql',format('update public.invoices set status=''paid'' where id=%L returning ''true''::text',v_invA),'expected','true','error','42501','rollback',true),
jsonb_build_object('name','Direct reading tampering denied','sql',format('update public.meter_readings set water_curr=11 where room_id=%L returning ''true''::text',v_roomA),'expected','true','error','42501','rollback',true),
jsonb_build_object('name','Direct receipt insertion denied','sql',format('insert into public.payments(org_id,invoice_id,amount_lak,method,received_by,request_id) values(%L,%L,1,''cash'',%L,gen_random_uuid()) returning ''true''::text',v_orgA,v_invA,v_a),'expected','true','error','42501','rollback',false),
jsonb_build_object('name','Direct receipt deletion denied','sql',format('delete from public.payments where invoice_id=%L returning ''true''::text',v_invA),'expected','true','error','42501','rollback',true),
jsonb_build_object('name','Settle remaining balance','sql',format('select (public.record_payment(%L,%L,565000,''transfer'',''audit-final'',%L) is not null)::text',v_orgA,v_invA,v_request2),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Invoice paid only at exact full total','sql',format('select (status=''paid'' and paid_at is not null and total_lak=(select sum(amount_lak) from public.payments where invoice_id=%L))::text from public.invoices where id=%L',v_invA,v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Retry after settlement remains idempotent','sql',format('select (public.record_payment(%L,%L,565000,''transfer'',''audit-final'',%L) is not null)::text',v_orgA,v_invA,v_request2),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','New payment on settled invoice rejected','sql',format('select public.record_payment(%L,%L,1,''cash'',''audit-extra'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','already paid','rollback',false),
jsonb_build_object('name','Cannot self-add platform admin','sql',format('insert into public.platform_admins(user_id) values(%L) returning ''true''::text',v_a),'expected','true','error','42501','rollback',false),
jsonb_build_object('name','Cannot change owner membership','sql',format('select public.manage_member(%L,%L,''staff'')::text',v_orgA,v_a),'expected','true','error','cannot change owner','rollback',false),
jsonb_build_object('name','Owner cannot approve subscription','sql',format('select public.approve_payment(gen_random_uuid())::text'),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','One active tenant enforced','sql',format('insert into public.tenants(org_id,room_id,name,start_date) values(%L,%L,''QA duplicate'',''2026-01-01'') returning ''true''::text',v_orgA,v_roomA),'expected','true','error','23505','rollback',false),
jsonb_build_object('name','Confirmed reservation created','sql',format('with x as(insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values(%L,%L,''QA reservation'',''2027-03-01'',''2027-03-10'') returning id) select (count(*)=1)::text from x',v_orgA,v_roomA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Overlap reservation rejected','sql',format('insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values(%L,%L,''QA overlap'',''2027-03-05'',''2027-03-12'') returning ''true''::text',v_orgA,v_roomA),'expected','true','error','reservation overlaps','rollback',false),
jsonb_build_object('name','Adjacent reservation accepted','sql',format('with x as(insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values(%L,%L,''QA adjacent'',''2027-03-10'',''2027-03-12'') returning id) select (count(*)=1)::text from x',v_orgA,v_roomA),'expected','true','error',null,'rollback',false));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_staff::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_staff,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','Staff sees own org rooms','sql',format('select (count(*)=1)::text from public.rooms where id=%L',v_roomA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Staff cannot read invoices','sql',format('select (count(*)=0)::text from public.invoices where id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Staff cannot read receipts','sql',format('select (count(*)=0)::text from public.payments where invoice_id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Staff cannot read tenant personal records','sql',format('select (count(*)=0)::text from public.tenants where id=%L',v_tenantA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Staff cannot record payment RPC','sql',format('select public.record_payment(%L,%L,1,''cash'',''staff'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Staff cannot create invitations','sql',format('select public.create_invitation(%L,''qa@homora.invalid'',''manager'',null)::text',v_orgA),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Staff cannot self-promote','sql',format('with changed as(update public.org_members set role=''owner'' where user_id=%L returning user_id) select (count(*)=0)::text from changed',v_staff),'expected','true','error',null,'rollback',true));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_manager::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_manager,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','Manager sees own invoice','sql',format('select (count(*)=1)::text from public.invoices where id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Manager cannot read other org invoice','sql',format('select (count(*)=0)::text from public.invoices where id=%L',v_invB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Manager cannot alter membership','sql',format('select public.manage_member(%L,%L,''manager'')::text',v_orgA,v_staff),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Manager cannot approve subscription','sql',format('select public.approve_payment(gen_random_uuid())::text'),'expected','true','error','forbidden','rollback',false));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_guest::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_guest,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','Forged user_metadata owner grants no membership','sql',format('select (count(*)=0)::text from public.rooms where id=%L',v_roomA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Wrong email cannot redeem invitation','sql',format('select public.accept_invitation(%L)::text',v_token),'expected','true','error','invitation invalid or expired','rollback',false),
jsonb_build_object('name','Unknown user cannot bill org','sql',format('select public.generate_invoice(%L,%L,%L,''2027-01-01'',10,11,10,11)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','forbidden','rollback',false));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_tuser::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_tuser,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','Tenant accepts matching confirmed-email invitation','sql',format('select (public.accept_invitation(%L)=%L::uuid)::text',v_token,v_orgA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Invitation replay denied','sql',format('select public.accept_invitation(%L)::text',v_token),'expected','true','error','invitation invalid or expired','rollback',false),
jsonb_build_object('name','Tenant sees own invoice','sql',format('select (count(*)=1)::text from public.invoices where id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Tenant sees own two receipts','sql',format('select (count(*)=2)::text from public.payments where invoice_id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Tenant cannot see other org invoice','sql',format('select (count(*)=0)::text from public.invoices where id=%L',v_invB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Tenant cannot create org by onboarding','sql',format('select public.complete_onboarding(''{"terms_accepted":true}''::jsonb)::text'),'expected','true','error','invited tenant cannot create organization','rollback',false),
jsonb_build_object('name','Tenant cannot record receipt','sql',format('select public.record_payment(%L,%L,1,''cash'',''tenant'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','forbidden','rollback',false));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_a,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','Ending tenancy updates room vacant','sql',format('with x as(update public.tenants set active=false,end_date=''2026-12-31'' where id=%L returning id) select (count(*)=1)::text from x',v_tenantA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Room is vacant after move-out','sql',format('select (status=''vacant'')::text from public.rooms where id=%L',v_roomA),'expected','true','error',null,'rollback',false));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_tuser::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_tuser,'role','authenticated','user_metadata',jsonb_build_object('role','owner'))::text,true);
v_cases := jsonb_build_array(jsonb_build_object('name','Ended tenancy loses invoice access immediately','sql',format('select (count(*)=0)::text from public.invoices where id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Ended tenancy loses receipt access immediately','sql',format('select (count(*)=0)::text from public.payments where invoice_id=%L',v_invA),'expected','true','error',null,'rollback',false));
for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;

perform set_config('request.jwt.claim.sub',v_a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_a,'role','authenticated')::text,true);
v_cases:=jsonb_build_array(jsonb_build_object('name','Cross-org contract tenant rejected','sql',format('insert into public.contracts(org_id,room_id,tenant_id,start_date,rent_lak) values(%L,%L,%L,''2026-01-01'',1000000) returning ''true''::text',v_orgA,v_roomA,v_tenantB),'expected','true','error','tenant and room do not match','rollback',false),
jsonb_build_object('name','Cross-org deposit rejected','sql',format('insert into public.deposits(org_id,tenant_id,amount_lak) values(%L,%L,1000000) returning ''true''::text',v_orgA,v_tenantB),'expected','true','error','tenant does not belong','rollback',false),
jsonb_build_object('name','Negative expense rejected','sql',format('insert into public.expenses(org_id,property_id,title,category,amount_lak,spent_on) values(%L,%L,''QA expense'',''QA'',-1,''2026-12-01'') returning ''true''::text',v_orgA,v_propA),'expected','true','error','23514','rollback',false),
jsonb_build_object('name','Maintenance room/property mismatch rejected','sql',format('insert into public.maintenance(org_id,property_id,room_id,title) values(%L,%L,%L,''QA mismatch'') returning ''true''::text',v_orgA,v_propA,v_roomB),'expected','true','error','room and property do not match','rollback',false),
jsonb_build_object('name','Valid maintenance creation succeeds','sql',format('with x as(insert into public.maintenance(org_id,property_id,room_id,title) values(%L,%L,%L,''QA rollback repair'') returning id) select (count(*)=1)::text from x',v_orgA,v_propA,v_roomA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Maintenance creates owner notification','sql',format('select (count(*)>0)::text from public.notifications where org_id=%L',v_orgA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Invalid reservation range rejected','sql',format('insert into public.reservations(org_id,room_id,guest_name,check_in,check_out) values(%L,%L,''QA invalid'',''2027-04-10'',''2027-04-01'') returning ''true''::text',v_orgA,v_roomA),'expected','true','error','22000','rollback',false),
jsonb_build_object('name','Owner cannot reject subscription as platform admin','sql',format('select public.reject_payment(gen_random_uuid(),''QA'')::text'),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Invalid invitation role rejected','sql',format('select public.create_invitation(%L,''qa@homora.invalid'',''owner'',null)::text',v_orgA),'expected','true','error','invalid invitation','rollback',false),
jsonb_build_object('name','Cannot overwrite another user profile','sql',format('with x as(update public.profiles set full_name=''QA tamper'' where id=%L returning id) select (count(*)=0)::text from x',v_b),'expected','true','error',null,'rollback',true),
jsonb_build_object('name','Unconfirmed recipient metadata cannot be forged','sql',format('insert into public.payment_submissions(org_id,plan_id,amount_lak,slip_path,reviewed_at) select %L,id,price_lak,%L||''/qa-rejected.png'',now() from public.plans where code=''basic'' returning ''true''::text',v_orgA,v_orgA),'expected','true','error','invalid subscription submission','rollback',false),
jsonb_build_object('name','Subscription underpayment rejected','sql',format('insert into public.payment_submissions(org_id,plan_id,amount_lak,slip_path) select %L,id,price_lak-1,%L||''/qa-underpay.png'' from public.plans where code=''basic'' returning ''true''::text',v_orgA,v_orgA),'expected','true','error','invalid subscription submission','rollback',false));for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('role','postgres',true);
update public.subscriptions set status='past_due',trial_ends_at=now()-interval '1 day',current_period_end=now()-interval '1 day' where org_id=v_orgA;
perform set_config('role','authenticated',true);perform set_config('request.jwt.claim.sub',v_a::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_a,'role','authenticated')::text,true);
v_cases:=jsonb_build_array(jsonb_build_object('name','Expired subscription remains readable to owner','sql',format('select (count(*)=1)::text from public.invoices where id=%L',v_invA),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Expired subscription cannot generate invoice','sql',format('select public.generate_invoice(%L,%L,%L,''2027-01-01'',10,11,10,11)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Expired subscription cannot record payment','sql',format('select public.record_payment(%L,%L,1,''cash'',''QA'',gen_random_uuid())::text',v_orgA,v_invA),'expected','true','error','forbidden','rollback',false),
jsonb_build_object('name','Expired subscription cannot add room','sql',format('insert into public.rooms(org_id,property_id,room_no,rent_lak) values(%L,%L,''QA expired'',1) returning ''true''::text',v_orgA,v_propA),'expected','true','error','subscription expired','rollback',false),
jsonb_build_object('name','Expired subscription cannot add property','sql',format('insert into public.properties(org_id,name) values(%L,''QA expired'') returning ''true''::text',v_orgA),'expected','true','error','42501','rollback',false),
jsonb_build_object('name','Owner can revoke staff after expiry','sql',format('select public.manage_member(%L,%L,null)::text',v_orgA,v_staff),'expected','','error',null,'rollback',false),
jsonb_build_object('name','Revoked staff membership gone','sql',format('select (count(*)=0)::text from public.org_members where org_id=%L and user_id=%L',v_orgA,v_staff),'expected','true','error',null,'rollback',false));for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('request.jwt.claim.sub',v_staff::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',v_staff,'role','authenticated')::text,true);
v_cases:=jsonb_build_array(jsonb_build_object('name','Revoked staff loses room access immediately','sql',format('select (count(*)=0)::text from public.rooms where id=%L',v_roomA),'expected','true','error',null,'rollback',false));for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('role','postgres',true);
v_report:=v_report||jsonb_build_array(jsonb_build_object('name','Slip bucket private with 5MB JPEG PNG WebP restriction','pass',(select not public and file_size_limit=5242880 and allowed_mime_types @> array['image/jpeg','image/png','image/webp'] and cardinality(allowed_mime_types)=3 from storage.buckets where id='slips')));


perform set_config('role','postgres',true);
update public.subscriptions set plan_id=(select id from public.plans where code='free'),status='active',current_period_end=now()+interval '1 day' where org_id=v_orgB;
perform set_config('role','authenticated',true);
perform set_config('request.jwt.claim.sub',v_b::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',v_b,'role','authenticated')::text,true);
v_orgC:=public.create_organization('ROLLBACK ONLY second org');
v_cases:=jsonb_build_array(jsonb_build_object('name','Rooms can be added up to actual Free plan quota','sql',format('with x as(insert into public.rooms(org_id,property_id,room_no,rent_lak) select %L,%L,''QA-quota-''||g,1000000 from generate_series(1,4) g returning id) select (count(*)=4)::text from x',v_orgB,v_propB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Sixth room rejected by five-room quota','sql',format('insert into public.rooms(org_id,property_id,room_no,rent_lak) values(%L,%L,''QA-over-quota'',1000000) returning ''true''::text',v_orgB,v_propB),'expected','true','error','room limit reached','rollback',false),
jsonb_build_object('name','Quota rejection did not leave extra room','sql',format('select (count(*)=5)::text from public.rooms where org_id=%L',v_orgB),'expected','true','error',null,'rollback',false),
jsonb_build_object('name','Onboarding cannot be repeated for another trial','sql',format('select public.complete_onboarding(%L::jsonb)::text',v_details),'expected','true','error','already onboarded','rollback',false),
jsonb_build_object('name','Second organization does not receive another trial','sql',format('select (status=''past_due'' and trial_ends_at is null)::text from public.subscriptions where org_id=%L',v_orgC),'expected','true','error',null,'rollback',false));for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('role','anon',true);
perform set_config('request.jwt.claim.sub','',true);
perform set_config('request.jwt.claims','{"role":"anon"}',true);
v_cases:=jsonb_build_array(jsonb_build_object('name','Anonymous direct room access denied','sql',format('select count(*)::text from public.rooms where id=%L',v_roomA),'expected','true','error','42501','rollback',false),
jsonb_build_object('name','Anonymous billing RPC execution denied','sql',format('select public.generate_invoice(%L,%L,%L,''2026-12-01'',0,1,0,1)::text',v_orgA,v_roomA,v_tenantA),'expected','true','error','42501','rollback',false));for v_case in select value from jsonb_array_elements(v_cases) loop
 v_actual:=null;v_error:=null;v_state:=null;
 begin
  begin
   execute (v_case->>'sql') into v_actual;
   if (v_case->>'rollback')::boolean then raise exception using errcode='PZ998',message='rollback isolated case';end if;
  exception when sqlstate 'PZ998' then null;end;
 exception when others then get stacked diagnostics v_state=returned_sqlstate,v_error=message_text;end;
 v_pass:=case when v_case->>'error' is not null then v_state=v_case->>'error' or position(v_case->>'error' in coalesce(v_error,''))>0 else v_error is null and v_actual is not distinct from v_case->>'expected' end;
 v_report:=v_report||jsonb_build_array(jsonb_build_object('name',v_case->>'name','pass',coalesce(v_pass,false),'actual',v_actual,'sqlstate',v_state,'error',v_error));
end loop;
perform set_config('role','postgres',true);

  raise exception using errcode='PZ999',message='rollback all synthetic audit fixtures';
 exception when sqlstate 'PZ999' then null;end;
 v_restored:=not exists(select 1 from auth.users where id in(v_a,v_b,v_staff,v_manager,v_guest,v_tuser))
 and not exists(select 1 from public.organizations where id in(v_orgA,v_orgB,v_orgC))
 and not exists(select 1 from public.invoices where id in(v_invA,v_invB));
 perform set_config('homora.audit_report',jsonb_build_object('checks',v_report,'fixtures_rolled_back',v_restored,'current_role',current_user)::text,true);
end $audit$;
select current_setting('homora.audit_report')::jsonb as report;