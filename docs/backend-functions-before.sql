-- Read-only metadata export before the authorized HOMORA migration.
-- Recovery reference only; do not run blindly against a newer schema.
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
