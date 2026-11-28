-- Prevent authenticated outsiders from probing another organization's subscription.
-- Keep the private lookup available only to guarded definer functions/triggers.
begin;
create function homora_private.subscription_is_active(p_org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.subscriptions s where s.org_id=p_org and ((s.status='trial' and s.trial_ends_at>now()) or (s.status='active' and (s.current_period_end is null or s.current_period_end>now()))));
$$;
revoke all on function homora_private.subscription_is_active(uuid) from public,anon,authenticated;
create or replace function public.subscription_active(p_org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (public.is_member(p_org) or public.is_platform_admin()) and homora_private.subscription_is_active(p_org);
$$;
revoke all on function public.subscription_active(uuid) from public,anon;
grant execute on function public.subscription_active(uuid) to authenticated;
create or replace function public.enforce_room_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare v_max integer; begin
 if auth.uid() is not null and not public.has_role(new.org_id,array['owner','manager']) then raise exception 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.org_id::text,0));
 if not homora_private.subscription_is_active(new.org_id) then raise exception 'subscription expired';end if;
 select p.max_rooms into v_max from public.subscriptions s join public.plans p on p.id=s.plan_id where s.org_id=new.org_id;
 if v_max is not null and (select count(*) from public.rooms where org_id=new.org_id)>=v_max then raise exception 'room limit reached for plan';end if;
 return new;
end $$;

create or replace function public.accept_invitation(p_token text) returns uuid language plpgsql security definer set search_path='' as $$
declare v public.invitations%rowtype;v_email text;begin
 if auth.uid() is null then raise exception 'not authenticated';end if;
 select email into v_email from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if v_email is null then raise exception 'verified email required';end if;
 select i.* into v from public.invitations i join homora_private.invitation_tokens t on t.invitation_id=i.id where t.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and i.accepted_at is null and i.expires_at>now() for update of i;
 if not found or v.email<>lower(v_email) then raise exception 'invitation invalid or expired';end if;
 if not homora_private.subscription_is_active(v.org_id) then raise exception 'subscription expired';end if;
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

commit;
