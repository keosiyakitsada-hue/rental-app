-- Reviewed against rental_saas metadata on 2026-11-28. Additive, no business-data reset.
-- Apply only after backup and staging verification; NOT applied to production by this task.
begin;
create schema if not exists homora_private;
revoke all on schema homora_private from public, anon, authenticated;

-- RLS does not protect TRUNCATE. Remove non-row privileges from API roles.
do $$ declare t text; begin
 foreach t in array array['organizations','org_members','platform_admins','plans','properties','rooms','tenants','subscriptions','payment_submissions','meter_readings','invoices'] loop
  execute format('revoke truncate, references, trigger on public.%I from anon, authenticated',t);
 end loop;
end $$;
-- Preserve existing helper bodies and role predicates, narrow who may call them.
revoke execute on function public.is_member(uuid), public.has_role(uuid,text[]), public.is_platform_admin(), public.subscription_active(uuid) from public, anon;
grant execute on function public.is_member(uuid), public.has_role(uuid,text[]), public.is_platform_admin(), public.subscription_active(uuid) to authenticated;
revoke execute on function public.check_room_org(),public.enforce_room_limit(),public.sync_room_status(),public.rls_auto_enable() from public, anon, authenticated;

alter table public.properties add column country text not null default 'Laos', add column province text not null default '', add column district text not null default '', add column property_type text not null default 'dormitory', add column planned_rooms integer not null default 1 check (planned_rooms>0), add column property_status text not null default 'operating';
alter table public.properties add constraint homora_rates_nonnegative check (water_rate>=0 and elec_rate>=0) not valid;
alter table public.rooms add constraint homora_rent_nonnegative check (rent_lak>=0) not valid;
alter table public.meter_readings add constraint homora_meters_nonnegative check (water_prev>=0 and elec_prev>=0 and month=date_trunc('month',month)::date) not valid;
alter table public.invoices add constraint homora_invoice_amount check (rent_lak>=0 and water_lak>=0 and elec_lak>=0 and total_lak=rent_lak+water_lak+elec_lak and month=date_trunc('month',month)::date) not valid;

create table public.profiles(id uuid primary key references auth.users(id), full_name text not null check(length(trim(full_name)) between 1 and 120), phone text not null, language text not null default 'lo' check(language in ('lo','en')), terms_accepted_at timestamptz not null default now());
create table public.payments(id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id), invoice_id uuid not null references public.invoices(id), amount_lak bigint not null check(amount_lak>0), method text not null check(method in ('cash','transfer')), reference text, received_at timestamptz not null default now(), received_by uuid not null references auth.users(id), request_id uuid not null unique, created_at timestamptz not null default now());
create index payments_invoice_idx on public.payments(invoice_id);
create index payments_org_date_idx on public.payments(org_id,received_at);
create table public.contracts(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),tenant_id uuid not null references public.tenants(id),room_id uuid not null references public.rooms(id), start_date date not null,end_date date, rent_lak bigint not null check(rent_lak>=0),status text not null default 'active' check(status in ('active','ended')),notes text,created_at timestamptz not null default now(),check(end_date is null or end_date>=start_date));
create table public.reservations(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),room_id uuid not null references public.rooms(id),guest_name text not null check(length(trim(guest_name))>0),phone text,check_in date not null,check_out date not null,status text not null default 'confirmed' check(status in ('confirmed','completed','cancelled')),notes text,created_at timestamptz not null default now(),check(check_out>check_in));
create table public.deposits(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),tenant_id uuid not null references public.tenants(id),amount_lak bigint not null check(amount_lak>0),status text not null default 'held' check(status in ('held','refunded')),notes text,created_at timestamptz not null default now());
create table public.expenses(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),property_id uuid not null references public.properties(id),title text not null check(length(trim(title))>0),category text not null,amount_lak bigint not null check(amount_lak>0),spent_on date not null default current_date,notes text,created_at timestamptz not null default now());
create table public.maintenance(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),property_id uuid not null references public.properties(id),room_id uuid references public.rooms(id),title text not null check(length(trim(title))>0),description text,status text not null default 'open' check(status in ('open','in_progress','completed','cancelled')),created_at timestamptz not null default now());
create table public.notifications(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),user_id uuid not null references auth.users(id),title text not null,body text not null,read_at timestamptz,created_at timestamptz not null default now());
create table public.tenant_users(user_id uuid not null references auth.users(id),tenant_id uuid not null references public.tenants(id),org_id uuid not null references public.organizations(id),primary key(user_id,tenant_id));
create table public.invitations(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.organizations(id),email text not null,role text not null check(role in ('manager','staff','tenant')),tenant_id uuid references public.tenants(id),expires_at timestamptz not null default now()+interval '7 days',accepted_at timestamptz,created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),check((role='tenant')=(tenant_id is not null)));
create table homora_private.invitation_tokens(invitation_id uuid primary key references public.invitations(id) on delete cascade,token_hash text not null unique);

-- New tables have explicit privileges and row policies, independent of project defaults.
do $$ declare t text; begin
 foreach t in array array['contracts','reservations','deposits','expenses','maintenance'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select,insert,update on public.%I to authenticated',t);
  execute format('create policy homora_read on public.%I for select to authenticated using(public.has_role(org_id,array[''owner'',''manager'']))',t);
  execute format('create policy homora_insert on public.%I for insert to authenticated with check(public.has_role(org_id,array[''owner'',''manager'']) and public.subscription_active(org_id))',t);
  execute format('create policy homora_update on public.%I for update to authenticated using(public.has_role(org_id,array[''owner'',''manager'']) and public.subscription_active(org_id)) with check(public.has_role(org_id,array[''owner'',''manager'']) and public.subscription_active(org_id))',t);
  execute format('create index on public.%I(org_id)',t);
 end loop;
 foreach t in array array['profiles','payments','notifications','tenant_users','invitations'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
create policy maintenance_staff_read on public.maintenance for select to authenticated using(public.is_member(org_id));
create policy profile_read on public.profiles for select to authenticated using(id=(select auth.uid()));
grant update(full_name,phone,language) on public.profiles to authenticated;
create policy profile_update on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy payments_read on public.payments for select to authenticated using(public.has_role(org_id,array['owner','manager']));
create policy notification_read on public.notifications for select to authenticated using(user_id=(select auth.uid()) and public.is_member(org_id));
grant update(read_at) on public.notifications to authenticated;
create policy notification_update on public.notifications for update to authenticated using(user_id=(select auth.uid()) and public.is_member(org_id)) with check(user_id=(select auth.uid()) and public.is_member(org_id));
create policy invitation_read on public.invitations for select to authenticated using(public.has_role(org_id,array['owner']));
create policy tenant_user_read on public.tenant_users for select to authenticated using(user_id=(select auth.uid()));
create index tenant_users_org_idx on public.tenant_users(org_id);
create index notifications_user_org_idx on public.notifications(user_id,org_id);
create index invitations_org_idx on public.invitations(org_id);

-- Relationship validation on BOTH inserts and updates, and immutable tenant scope.
create function homora_private.validate_links() returns trigger language plpgsql security invoker set search_path='' as $$
declare v_tenant uuid; begin
 if tg_op='UPDATE' and new.org_id is distinct from old.org_id then raise exception 'organization is immutable'; end if;
 if tg_table_name='rooms' then
  if not exists(select 1 from public.properties where id=new.property_id and org_id=new.org_id) then raise exception 'property does not belong to organization';end if;
  if new.status is distinct from (case when exists(select 1 from public.tenants where room_id=new.id and active) then 'occupied' else 'vacant' end) then raise exception 'room status must match active tenancy';end if;
  if tg_op='UPDATE' and new.property_id<>old.property_id then raise exception 'room property is immutable';end if;
 elsif tg_table_name in ('tenants','meter_readings','invoices','contracts','reservations') then
  perform 1 from public.rooms where id=new.room_id and org_id=new.org_id for update;
  if not found then raise exception 'room does not belong to organization';end if;
  if tg_op='UPDATE' and new.room_id<>old.room_id then raise exception 'room is immutable';end if;
  if tg_table_name in ('invoices','contracts') then
   if new.tenant_id is not null and not exists(select 1 from public.tenants where id=new.tenant_id and room_id=new.room_id and org_id=new.org_id) then raise exception 'tenant and room do not match';end if;
  end if;
  if tg_table_name='reservations' then
   if new.status='confirmed' then
   if exists(select 1 from public.reservations r where r.room_id=new.room_id and r.id<>new.id and r.status='confirmed' and daterange(r.check_in,r.check_out,'[)') && daterange(new.check_in,new.check_out,'[)')) then raise exception 'reservation overlaps';end if;
   end if;
  end if;
 elsif tg_table_name='deposits' then
  if not exists(select 1 from public.tenants where id=new.tenant_id and org_id=new.org_id) then raise exception 'tenant does not belong to organization';end if;
 elsif tg_table_name in ('expenses','maintenance') then
  if not exists(select 1 from public.properties where id=new.property_id and org_id=new.org_id) then raise exception 'property does not belong to organization';end if;
  if tg_table_name='maintenance' then
   if new.room_id is not null and not exists(select 1 from public.rooms where id=new.room_id and org_id=new.org_id and property_id=new.property_id) then raise exception 'room and property do not match';end if;
  end if;
 end if;
 return new;
end $$;
revoke all on function homora_private.validate_links() from public,anon,authenticated;
do $$ declare t text; begin
 foreach t in array array['properties','rooms','tenants','meter_readings','invoices','contracts','reservations','deposits','expenses','maintenance'] loop
  execute format('create trigger homora_validate before insert or update on public.%I for each row execute function homora_private.validate_links()',t);
 end loop;
end $$;

-- Serialize room creation per org to enforce subscription room limits under concurrency.
create or replace function public.enforce_room_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare v_max integer; begin
 perform pg_advisory_xact_lock(hashtextextended(new.org_id::text,0));
 if not public.subscription_active(new.org_id) then raise exception 'subscription expired';end if;
 select p.max_rooms into v_max from public.subscriptions s join public.plans p on p.id=s.plan_id where s.org_id=new.org_id;
 if v_max is not null and (select count(*) from public.rooms where org_id=new.org_id)>=v_max then raise exception 'room limit reached for plan';end if;
 return new;
end $$;
create or replace function public.sync_room_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.room_id<>new.room_id then raise exception 'room is immutable';end if;
 update public.rooms r set status=case when exists(select 1 from public.tenants t where t.room_id=r.id and t.active) then 'occupied' else 'vacant' end where r.id=new.room_id and r.org_id=new.org_id;
 return new;
end $$;
-- Direct billing writes are revoked in the separate cutover migration only after
-- the React frontend is released. Keep the existing frontend working during transition.
-- Historical financial rows cannot be deleted through cascading operational deletes.
revoke delete on public.properties,public.rooms,public.tenants from authenticated,anon;

create function public.homora_capabilities() returns jsonb language sql stable security invoker set search_path='' as $$ select '{"version":1}'::jsonb $$;
revoke all on function public.homora_capabilities() from public,anon;
grant execute on function public.homora_capabilities() to authenticated;

create or replace function public.create_organization(p_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare v_org uuid;v_plan uuid;v_eligible boolean;begin
 if auth.uid() is null then raise exception 'not authenticated';end if;
 if length(trim(coalesce(p_name,''))) not between 1 and 160 then raise exception 'name required';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,1));
 select not exists(select 1 from public.organizations where created_by=auth.uid()) into v_eligible;
 select id into strict v_plan from public.plans where code='basic';
 insert into public.organizations(name,created_by) values(trim(p_name),auth.uid()) returning id into v_org;
 insert into public.org_members(org_id,user_id,role) values(v_org,auth.uid(),'owner');
 insert into public.subscriptions(org_id,plan_id,status,trial_ends_at) values(v_org,v_plan,case when v_eligible then 'trial' else 'past_due' end,case when v_eligible then now()+interval '14 days' else null end);
 return v_org;
end $$;
revoke all on function public.create_organization(text) from public,anon;
grant execute on function public.create_organization(text) to authenticated;

create function public.complete_onboarding(p_details jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare v_org uuid;v_name text;begin
 if auth.uid() is null then raise exception 'not authenticated';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,1));
 if exists(select 1 from public.org_members where user_id=auth.uid()) then raise exception 'already onboarded';end if;
 if exists(select 1 from public.tenant_users where user_id=auth.uid()) then raise exception 'invited tenant cannot create organization';end if;
 if (p_details->>'terms_accepted')::boolean is distinct from true then raise exception 'terms acceptance required';end if;
 if length(trim(coalesce(p_details->>'full_name','')))=0 or length(trim(coalesce(p_details->>'phone','')))<5 then raise exception 'name and phone required';end if;
 v_name:=trim(p_details->>'property_name');
 if v_name is null or length(v_name)=0 then raise exception 'property name required';end if;
 if coalesce(p_details->>'property_type','') not in ('dormitory','apartment','house','commercial') or coalesce(p_details->>'property_status','') not in ('operating','construction') then raise exception 'invalid property details';end if;
 insert into public.profiles(id,full_name,phone) values(auth.uid(),trim(p_details->>'full_name'),trim(p_details->>'phone')) on conflict(id) do nothing;
 v_org:=public.create_organization(v_name);
 insert into public.properties(org_id,name,country,province,district,property_type,planned_rooms,property_status) values(v_org,v_name,coalesce(p_details->>'country','Laos'),coalesce(p_details->>'province',''),coalesce(p_details->>'district',''),p_details->>'property_type',coalesce((p_details->>'planned_rooms')::integer,1),p_details->>'property_status');
 return v_org;
end $$;
revoke all on function public.complete_onboarding(jsonb) from public,anon;
grant execute on function public.complete_onboarding(jsonb) to authenticated;

create function public.generate_invoice(p_org uuid,p_room uuid,p_tenant uuid,p_month date,p_water_prev integer,p_water_curr integer,p_elec_prev integer,p_elec_curr integer) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.rooms%rowtype;p public.properties%rowtype;v_id uuid;v_water bigint;v_elec bigint;v_prev public.meter_readings%rowtype;begin
 if auth.uid() is null or not public.has_role(p_org,array['owner','manager']) or not public.subscription_active(p_org) then raise exception 'forbidden';end if;
 if p_month is null or p_month<>date_trunc('month',p_month)::date or p_water_prev is null or p_water_curr is null or p_elec_prev is null or p_elec_curr is null or p_water_prev<0 or p_elec_prev<0 or p_water_curr<p_water_prev or p_elec_curr<p_elec_prev then raise exception 'invalid meter values';end if;
 select * into r from public.rooms where id=p_room and org_id=p_org for update;
 if not found then raise exception 'room not found';end if;
 if not exists(select 1 from public.tenants where id=p_tenant and room_id=p_room and org_id=p_org and active and start_date<=(p_month+interval '1 month'-interval '1 day')::date and (end_date is null or end_date>=p_month)) then raise exception 'active tenant not found';end if;
 select * into strict p from public.properties where id=r.property_id and org_id=p_org;
 select * into v_prev from public.meter_readings where room_id=p_room and month<p_month order by month desc limit 1;
 if found and (v_prev.water_curr<>p_water_prev or v_prev.elec_curr<>p_elec_prev) then raise exception 'previous readings have changed';end if;
 if exists(select 1 from public.meter_readings where room_id=p_room and month>p_month) then raise exception 'cannot insert before a later reading';end if;
 v_water:=(p_water_curr::bigint-p_water_prev)*p.water_rate;v_elec:=(p_elec_curr::bigint-p_elec_prev)*p.elec_rate;
 insert into public.meter_readings(org_id,room_id,month,water_prev,water_curr,elec_prev,elec_curr) values(p_org,p_room,p_month,p_water_prev,p_water_curr,p_elec_prev,p_elec_curr);
 insert into public.invoices(org_id,room_id,tenant_id,month,rent_lak,water_units,water_lak,elec_units,elec_lak,total_lak,status,paid_at) values(p_org,p_room,p_tenant,p_month,r.rent_lak,p_water_curr-p_water_prev,v_water,p_elec_curr-p_elec_prev,v_elec,r.rent_lak+v_water+v_elec,case when r.rent_lak+v_water+v_elec=0 then 'paid' else 'unpaid' end,case when r.rent_lak+v_water+v_elec=0 then now() else null end) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.generate_invoice(uuid,uuid,uuid,date,integer,integer,integer,integer) from public,anon;
grant execute on function public.generate_invoice(uuid,uuid,uuid,date,integer,integer,integer,integer) to authenticated;

create function public.record_payment(p_org uuid,p_invoice uuid,p_amount bigint,p_method text,p_reference text,p_request uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v public.invoices%rowtype;v_paid bigint;v_id uuid;v_existing public.payments%rowtype;begin
 if auth.uid() is null or not public.has_role(p_org,array['owner','manager']) or not public.subscription_active(p_org) then raise exception 'forbidden';end if;
 if p_amount is null or p_amount<=0 or p_method is null or p_method not in ('cash','transfer') or p_request is null then raise exception 'invalid payment';end if;
 select * into v from public.invoices where id=p_invoice and org_id=p_org for update;
 if not found then raise exception 'invoice not found';end if;
 select * into v_existing from public.payments where request_id=p_request;
 if found then
  if v_existing.org_id<>p_org or v_existing.invoice_id<>p_invoice or v_existing.amount_lak<>p_amount or v_existing.method<>p_method or v_existing.reference is distinct from nullif(trim(p_reference),'') then raise exception 'request already used';end if;
  return v_existing.id;
 end if;
 if v.status='paid' then raise exception 'invoice already paid';end if;
 select coalesce(sum(amount_lak),0) into v_paid from public.payments where invoice_id=p_invoice;
 if p_amount>v.total_lak-v_paid then raise exception 'amount exceeds balance';end if;
 insert into public.payments(org_id,invoice_id,amount_lak,method,reference,received_by,request_id) values(p_org,p_invoice,p_amount,p_method,nullif(trim(p_reference),''),auth.uid(),p_request) returning id into v_id;
 if v_paid+p_amount=v.total_lak then update public.invoices set status='paid',paid_at=now() where id=p_invoice;end if;
 return v_id;
end $$;
revoke all on function public.record_payment(uuid,uuid,bigint,text,text,uuid) from public,anon;
grant execute on function public.record_payment(uuid,uuid,bigint,text,text,uuid) to authenticated;

create function public.create_invitation(p_org uuid,p_email text,p_role text,p_tenant uuid default null) returns text language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_token text;begin
 if auth.uid() is null or not public.has_role(p_org,array['owner']) or not public.subscription_active(p_org) then raise exception 'forbidden';end if;
 if p_role is null or p_role not in ('manager','staff','tenant') or p_email is null or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'invalid invitation';end if;
 if (p_role='tenant')<>(p_tenant is not null) then raise exception 'tenant required for tenant invitation only';end if;
 if p_tenant is not null and not exists(select 1 from public.tenants where id=p_tenant and org_id=p_org and active) then raise exception 'tenant not found';end if;
 v_token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into public.invitations(org_id,email,role,tenant_id,created_by) values(p_org,lower(trim(p_email)),p_role,p_tenant,auth.uid()) returning id into v_id;
 insert into homora_private.invitation_tokens(invitation_id,token_hash) values(v_id,encode(sha256(convert_to(v_token,'UTF8')),'hex'));
 return v_token;
end $$;
create function public.accept_invitation(p_token text) returns uuid language plpgsql security definer set search_path='' as $$
declare v public.invitations%rowtype;v_email text;begin
 if auth.uid() is null then raise exception 'not authenticated';end if;
 select email into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if v_email is null then raise exception 'verified email required';end if;
 select i.* into v from public.invitations i join homora_private.invitation_tokens t on t.invitation_id=i.id where t.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and i.accepted_at is null and i.expires_at>now() for update of i;
 if not found or v.email<>lower(v_email) then raise exception 'invitation invalid or expired';end if;
 if not public.subscription_active(v.org_id) then raise exception 'subscription expired';end if;
 if not exists(select 1 from public.org_members where org_id=v.org_id and user_id=v.created_by and role='owner') then raise exception 'inviter no longer owner';end if;
 if v.role='tenant' then
  if not exists(select 1 from public.tenants where id=v.tenant_id and org_id=v.org_id and active) then raise exception 'tenancy inactive';end if;
  insert into public.tenant_users(user_id,tenant_id,org_id) values(auth.uid(),v.tenant_id,v.org_id) on conflict do nothing;
 else
  -- Never downgrade an existing member or elevate through an invitation replay.
  insert into public.org_members(org_id,user_id,role) values(v.org_id,auth.uid(),v.role) on conflict do nothing;
 end if;
 update public.invitations set accepted_at=now() where id=v.id;
 return v.org_id;
end $$;
revoke all on function public.create_invitation(uuid,text,text,uuid), public.accept_invitation(text) from public,anon;
grant execute on function public.create_invitation(uuid,text,text,uuid), public.accept_invitation(text) to authenticated;

-- Tenant access is bound to a verified accepted invitation, never editable JWT metadata.
create function homora_private.tenant_access(p_tenant uuid) returns boolean language sql stable security definer set search_path='' as $$select auth.uid() is not null and exists(select 1 from public.tenant_users u join public.tenants t on t.id=u.tenant_id and t.org_id=u.org_id where u.user_id=auth.uid() and t.id=p_tenant and t.active)$$;
revoke all on function homora_private.tenant_access(uuid) from public,anon;
grant usage on schema homora_private to authenticated;
grant execute on function homora_private.tenant_access(uuid) to authenticated;
create policy portal_invoice_read on public.invoices for select to authenticated using(homora_private.tenant_access(tenant_id));
create policy portal_contract_read on public.contracts for select to authenticated using(homora_private.tenant_access(tenant_id));
create policy portal_deposit_read on public.deposits for select to authenticated using(homora_private.tenant_access(tenant_id));
create policy portal_payment_read on public.payments for select to authenticated using(exists(select 1 from public.invoices i where i.id=invoice_id and homora_private.tenant_access(i.tenant_id)));
create policy portal_tenant_read on public.tenants for select to authenticated using(homora_private.tenant_access(id));
create policy portal_room_read on public.rooms for select to authenticated using(exists(select 1 from public.tenant_users u where u.user_id=(select auth.uid()) and u.org_id=rooms.org_id and homora_private.tenant_access(u.tenant_id) and exists(select 1 from public.tenants t where t.id=u.tenant_id and t.room_id=rooms.id)));

-- Subscription submissions cannot claim a different plan price, owner, or slip namespace.
create function homora_private.validate_submission() returns trigger language plpgsql security invoker set search_path='' as $$begin
 perform pg_advisory_xact_lock(hashtextextended(new.slip_path,3));
 if exists(select 1 from public.payment_submissions where slip_path=new.slip_path) then raise exception 'slip already submitted';end if;
 if new.amount_lak<>(select price_lak from public.plans where id=new.plan_id and active) or not exists(select 1 from public.plans where id=new.plan_id and active and price_lak>0) or new.slip_path not like new.org_id::text||'/%' or new.reviewed_at is not null or new.reviewed_by is not null then raise exception 'invalid subscription submission';end if;
 return new;
end $$;
revoke all on function homora_private.validate_submission() from public,anon,authenticated;
create trigger homora_submission before insert on public.payment_submissions for each row execute function homora_private.validate_submission();
-- Admin joins need organization names without granting unrelated business records.
create policy homora_admin_org_read on public.organizations for select to authenticated using(public.is_platform_admin());
-- Tenant organization names follow the same accepted, active tenancy mapping.
create policy homora_portal_org_read on public.organizations for select to authenticated using(exists(select 1 from public.tenant_users u where u.org_id=organizations.id and u.user_id=(select auth.uid()) and homora_private.tenant_access(u.tenant_id)));

create function homora_private.notify_maintenance() returns trigger language plpgsql security definer set search_path='' as $$begin
 insert into public.notifications(org_id,user_id,title,body)
 select new.org_id,user_id,'Maintenance / ສ້ອມແປງ',new.title from public.org_members where org_id=new.org_id and role in ('owner','manager');
 return new;
end $$;
revoke all on function homora_private.notify_maintenance() from public,anon,authenticated;
create trigger homora_maintenance_notify after insert on public.maintenance for each row execute function homora_private.notify_maintenance();

-- Bind storage uploads and reads to owners/admins; retain existing bucket and objects.
do $$ begin
 if to_regclass('storage.objects') is not null then
  execute $policy$alter policy slips_upload on storage.objects with check (bucket_id='slips' and public.has_role((storage.foldername(name))[1]::uuid,array['owner']))$policy$;
  execute $policy$alter policy slips_read on storage.objects using (bucket_id='slips' and (public.has_role((storage.foldername(name))[1]::uuid,array['owner']) or public.is_platform_admin()))$policy$;
 end if;
end $$;
create function public.list_staff(p_org uuid) returns table(user_id uuid,role text,email text,full_name text) language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not public.has_role(p_org,array['owner']) then raise exception 'forbidden';end if;
 return query select m.user_id,m.role,u.email::text,coalesce(nullif(u.raw_user_meta_data->>'full_name',''),p.full_name,'') from public.org_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id where m.org_id=p_org order by m.created_at,m.user_id;
end $$;
create function public.manage_member(p_org uuid,p_user uuid,p_role text) returns void language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is null or not public.has_role(p_org,array['owner']) then raise exception 'forbidden';end if;
 if p_user=auth.uid() or exists(select 1 from public.org_members where org_id=p_org and user_id=p_user and role='owner') then raise exception 'cannot change owner';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text,2));
 if p_role is null then delete from public.org_members where org_id=p_org and user_id=p_user;
 else
  if p_role not in ('manager','staff') or not public.subscription_active(p_org) then raise exception 'invalid role or inactive subscription';end if;
  update public.org_members set role=p_role where org_id=p_org and user_id=p_user;
  if not found then raise exception 'member not found';end if;
 end if;
end $$;
create function public.revoke_invitation(p_org uuid,p_invitation uuid) returns void language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is null or not public.has_role(p_org,array['owner']) then raise exception 'forbidden';end if;
 update public.invitations set expires_at=least(expires_at,now()) where id=p_invitation and org_id=p_org and accepted_at is null;
end $$;
revoke all on function public.list_staff(uuid),public.manage_member(uuid,uuid,text),public.revoke_invitation(uuid,uuid) from public,anon;
grant execute on function public.list_staff(uuid),public.manage_member(uuid,uuid,text),public.revoke_invitation(uuid,uuid) to authenticated;

commit;
