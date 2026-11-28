-- Test-only reconstruction of the existing public schema. Never apply to a live project.
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth, public to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
create table public.plans (
 id uuid default gen_random_uuid() not null,
 code text not null,
 name text not null,
 max_rooms int4,
 price_lak int8 default 0 not null,
 features jsonb default '{}'::jsonb not null,
 active bool default true not null
);
create table public.organizations (
 id uuid default gen_random_uuid() not null,
 name text not null,
 created_by uuid not null,
 created_at timestamptz default now() not null
);
create table public.org_members (
 org_id uuid not null,
 user_id uuid not null,
 role text not null,
 created_at timestamptz default now() not null
);
create table public.platform_admins (
 user_id uuid not null
);
create table public.subscriptions (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 plan_id uuid not null,
 status text not null,
 trial_ends_at timestamptz,
 current_period_end timestamptz,
 updated_at timestamptz default now() not null
);
create table public.payment_submissions (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 plan_id uuid not null,
 amount_lak int8 not null,
 slip_path text not null,
 status text default 'pending'::text not null,
 note text,
 submitted_by uuid default auth.uid() not null,
 reviewed_by uuid,
 reviewed_at timestamptz,
 created_at timestamptz default now() not null
);
create table public.rooms (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 property_id uuid not null,
 room_no text not null,
 rent_lak int8 default 0 not null,
 status text default 'vacant'::text not null,
 created_at timestamptz default now() not null
);
create table public.properties (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 name text not null,
 address text,
 created_at timestamptz default now() not null,
 water_rate int8 default 5000 not null,
 elec_rate int8 default 1500 not null
);
create table public.tenants (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 room_id uuid not null,
 name text not null,
 phone text,
 start_date date default CURRENT_DATE not null,
 end_date date,
 active bool default true not null,
 created_at timestamptz default now() not null
);
create table public.meter_readings (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 room_id uuid not null,
 month date not null,
 water_prev int4 default 0 not null,
 water_curr int4 not null,
 elec_prev int4 default 0 not null,
 elec_curr int4 not null,
 created_at timestamptz default now() not null
);
create table public.invoices (
 id uuid default gen_random_uuid() not null,
 org_id uuid not null,
 room_id uuid not null,
 tenant_id uuid,
 month date not null,
 rent_lak int8 default 0 not null,
 water_units int4 default 0 not null,
 water_lak int8 default 0 not null,
 elec_units int4 default 0 not null,
 elec_lak int8 default 0 not null,
 total_lak int8 not null,
 status text default 'unpaid'::text not null,
 paid_at timestamptz,
 created_at timestamptz default now() not null
);
alter table public.plans add constraint plans_pkey PRIMARY KEY (id);
alter table public.plans add constraint plans_code_key UNIQUE (code);
alter table public.organizations add constraint organizations_pkey PRIMARY KEY (id);
alter table public.org_members add constraint org_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'manager'::text, 'staff'::text])));
alter table public.org_members add constraint org_members_pkey PRIMARY KEY (org_id, user_id);
alter table public.platform_admins add constraint platform_admins_pkey PRIMARY KEY (user_id);
alter table public.subscriptions add constraint subscriptions_status_check CHECK ((status = ANY (ARRAY['trial'::text, 'active'::text, 'past_due'::text, 'cancelled'::text])));
alter table public.subscriptions add constraint subscriptions_pkey PRIMARY KEY (id);
alter table public.subscriptions add constraint subscriptions_org_id_key UNIQUE (org_id);
alter table public.payment_submissions add constraint payment_submissions_amount_lak_check CHECK ((amount_lak > 0));
alter table public.invoices add constraint invoices_room_id_month_key UNIQUE (room_id, month);
alter table public.payment_submissions add constraint payment_submissions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));
alter table public.payment_submissions add constraint payment_submissions_pkey PRIMARY KEY (id);
alter table public.properties add constraint properties_pkey PRIMARY KEY (id);
alter table public.rooms add constraint rooms_status_check CHECK ((status = ANY (ARRAY['vacant'::text, 'occupied'::text])));
alter table public.rooms add constraint rooms_pkey PRIMARY KEY (id);
alter table public.rooms add constraint rooms_property_id_room_no_key UNIQUE (property_id, room_no);
alter table public.tenants add constraint tenants_pkey PRIMARY KEY (id);
alter table public.meter_readings add constraint meter_readings_check CHECK (((water_curr >= water_prev) AND (elec_curr >= elec_prev)));
alter table public.meter_readings add constraint meter_readings_pkey PRIMARY KEY (id);
alter table public.meter_readings add constraint meter_readings_room_id_month_key UNIQUE (room_id, month);
alter table public.invoices add constraint invoices_status_check CHECK ((status = ANY (ARRAY['unpaid'::text, 'paid'::text])));
alter table public.invoices add constraint invoices_pkey PRIMARY KEY (id);
alter table public.organizations add constraint organizations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table public.org_members add constraint org_members_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.org_members add constraint org_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.platform_admins add constraint platform_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.subscriptions add constraint subscriptions_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.subscriptions add constraint subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id);
alter table public.invoices add constraint invoices_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.invoices add constraint invoices_room_id_fkey FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE;
alter table public.invoices add constraint invoices_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL;
alter table public.payment_submissions add constraint payment_submissions_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.payment_submissions add constraint payment_submissions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id);
alter table public.payment_submissions add constraint payment_submissions_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES auth.users(id);
alter table public.payment_submissions add constraint payment_submissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id);
alter table public.properties add constraint properties_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.rooms add constraint rooms_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.rooms add constraint rooms_property_id_fkey FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE;
alter table public.tenants add constraint tenants_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.tenants add constraint tenants_room_id_fkey FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE;
alter table public.meter_readings add constraint meter_readings_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE;
alter table public.meter_readings add constraint meter_readings_room_id_fkey FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE;
CREATE OR REPLACE FUNCTION public.is_member(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from org_members
                 where org_id = p_org and user_id = auth.uid());
$function$
;
CREATE OR REPLACE FUNCTION public.has_role(p_org uuid, p_roles text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from org_members
                 where org_id = p_org and user_id = auth.uid()
                   and role = any(p_roles));
$function$
;
CREATE OR REPLACE FUNCTION public.is_platform_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from platform_admins where user_id = auth.uid());
$function$
;
CREATE OR REPLACE FUNCTION public.subscription_active(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from subscriptions s
    where s.org_id = p_org
      and ((s.status = 'trial'  and s.trial_ends_at > now())
        or (s.status = 'active' and (s.current_period_end is null
                                     or s.current_period_end > now())))
  );
$function$
;
CREATE OR REPLACE FUNCTION public.create_organization(p_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_plan uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'name required'; end if;

  insert into organizations (name, created_by) values (trim(p_name), auth.uid())
    returning id into v_org;
  insert into org_members (org_id, user_id, role) values (v_org, auth.uid(), 'owner');

  select id into v_plan from plans where code = 'basic';
  insert into subscriptions (org_id, plan_id, status, trial_ends_at)
    values (v_org, v_plan, 'trial', now() + interval '14 days');
  return v_org;
end $function$
;
CREATE OR REPLACE FUNCTION public.enforce_room_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_max int;
  v_count int;
begin
  if not subscription_active(new.org_id) then
    raise exception 'subscription expired';
  end if;
  select p.max_rooms into v_max
    from subscriptions s join plans p on p.id = s.plan_id
   where s.org_id = new.org_id;
  if v_max is not null then
    select count(*) into v_count from rooms where org_id = new.org_id;
    if v_count >= v_max then raise exception 'room limit reached for plan'; end if;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.approve_payment(p_submission uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v payment_submissions%rowtype;
begin
  if not is_platform_admin() then raise exception 'forbidden'; end if;

  select * into v from payment_submissions
   where id = p_submission and status = 'pending' for update;
  if not found then raise exception 'submission not found or already reviewed'; end if;

  update payment_submissions
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where id = v.id;

  update subscriptions
     set plan_id = v.plan_id,
         status = 'active',
         current_period_end = greatest(coalesce(current_period_end, now()), now())
                              + interval '30 days',
         updated_at = now()
   where org_id = v.org_id;
end $function$
;
CREATE OR REPLACE FUNCTION public.reject_payment(p_submission uuid, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not is_platform_admin() then raise exception 'forbidden'; end if;
  update payment_submissions
     set status = 'rejected', note = p_note,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_submission and status = 'pending';
end $function$
;
CREATE OR REPLACE FUNCTION public.check_room_org()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from rooms where id = new.room_id and org_id = new.org_id) then
    raise exception 'room does not belong to organization';
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.sync_room_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' and new.active then
    update rooms set status = 'occupied' where id = new.room_id;
  elsif tg_op = 'UPDATE' and old.active and not new.active then
    update rooms set status = 'vacant' where id = new.room_id;
  end if;
  return new;
end $function$
;
CREATE INDEX org_members_user_id_idx ON public.org_members USING btree (user_id);
CREATE INDEX payment_submissions_org_id_status_idx ON public.payment_submissions USING btree (org_id, status);
CREATE INDEX rooms_org_id_idx ON public.rooms USING btree (org_id);
CREATE INDEX properties_org_id_idx ON public.properties USING btree (org_id);
CREATE INDEX tenants_org_id_idx ON public.tenants USING btree (org_id);
CREATE INDEX tenants_room_id_idx ON public.tenants USING btree (room_id);
CREATE UNIQUE INDEX one_active_tenant_per_room ON public.tenants USING btree (room_id) WHERE active;
CREATE INDEX meter_readings_org_id_idx ON public.meter_readings USING btree (org_id);
CREATE INDEX invoices_org_id_status_idx ON public.invoices USING btree (org_id, status);
CREATE TRIGGER trg_invoices_org BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION check_room_org();
CREATE TRIGGER trg_meter_org BEFORE INSERT ON public.meter_readings FOR EACH ROW EXECUTE FUNCTION check_room_org();
CREATE TRIGGER trg_room_limit BEFORE INSERT ON public.rooms FOR EACH ROW EXECUTE FUNCTION enforce_room_limit();
CREATE TRIGGER trg_tenant_status AFTER INSERT OR UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION sync_room_status();
CREATE TRIGGER trg_tenants_org BEFORE INSERT ON public.tenants FOR EACH ROW EXECUTE FUNCTION check_room_org();
alter table public.plans enable row level security;
grant all on public.plans to authenticated;
alter table public.organizations enable row level security;
grant all on public.organizations to authenticated;
alter table public.org_members enable row level security;
grant all on public.org_members to authenticated;
alter table public.platform_admins enable row level security;
grant all on public.platform_admins to authenticated;
alter table public.subscriptions enable row level security;
grant all on public.subscriptions to authenticated;
alter table public.payment_submissions enable row level security;
grant all on public.payment_submissions to authenticated;
alter table public.rooms enable row level security;
grant all on public.rooms to authenticated;
alter table public.properties enable row level security;
grant all on public.properties to authenticated;
alter table public.tenants enable row level security;
grant all on public.tenants to authenticated;
alter table public.meter_readings enable row level security;
grant all on public.meter_readings to authenticated;
alter table public.invoices enable row level security;
grant all on public.invoices to authenticated;
create policy plans_read on public.plans for SELECT to authenticated using (active);
create policy org_read on public.organizations for SELECT to authenticated using (is_member(id));
create policy members_read on public.org_members for SELECT to authenticated using (is_member(org_id));
create policy sub_read on public.subscriptions for SELECT to authenticated using ((is_member(org_id) OR is_platform_admin()));
create policy pay_read on public.payment_submissions for SELECT to authenticated using ((has_role(org_id, ARRAY['owner'::text]) OR is_platform_admin()));
create policy pay_insert on public.payment_submissions for INSERT to authenticated with check ((has_role(org_id, ARRAY['owner'::text]) AND (status = 'pending'::text) AND (submitted_by = auth.uid())));
create policy room_write on public.rooms for ALL to authenticated using ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id))) with check ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id)));
create policy room_read on public.rooms for SELECT to authenticated using (is_member(org_id));
create policy prop_write on public.properties for ALL to authenticated using ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id))) with check ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id)));
create policy prop_read on public.properties for SELECT to authenticated using (is_member(org_id));
create policy tenants_read on public.tenants for SELECT to authenticated using (has_role(org_id, ARRAY['owner'::text, 'manager'::text]));
create policy tenants_write on public.tenants for ALL to authenticated using ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id))) with check ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id)));
create policy meter_read on public.meter_readings for SELECT to authenticated using (has_role(org_id, ARRAY['owner'::text, 'manager'::text]));
create policy meter_write on public.meter_readings for ALL to authenticated using ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id))) with check ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id)));
create policy inv_read on public.invoices for SELECT to authenticated using (has_role(org_id, ARRAY['owner'::text, 'manager'::text]));
create policy inv_write on public.invoices for ALL to authenticated using ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id))) with check ((has_role(org_id, ARRAY['owner'::text, 'manager'::text]) AND subscription_active(org_id)));
