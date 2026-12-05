-- The account type (buyer or store owner) is chosen once, on the first-visit profile step.
-- profile_completed_at marks that step as done: it is set the first time complete_profile runs and
-- never cleared (users cannot write it), so clearing the name or phone later does not reopen the choice.
alter table public.users add column if not exists profile_completed_at timestamptz;

-- Accounts that already went through the step keep their role (customers stay customers).
update public.users set profile_completed_at = updated_at
 where profile_completed_at is null and phone_e164 is not null;

-- Same as the 4-argument version, plus the account type. Name, phone and role are saved in one
-- transaction: a customer becomes a store owner only on the first completion.
create or replace function public.complete_profile(
  p_user_id uuid,
  p_name text,
  p_phone text,
  p_placeholder_names text[],
  p_store_owner boolean
) returns setof public.users
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(p_name);
begin
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'invalid name' using errcode = '22023';
  end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;

  update public.store_customers
     set display_name = v_name
   where user_id = p_user_id
     and display_name = any(coalesce(p_placeholder_names, '{}'));

  update public.store_customers
     set phone_e164 = p_phone
   where user_id = p_user_id
     and phone_e164 is null;

  return query
    update public.users u
       set name = v_name,
           phone_e164 = p_phone,
           platform_role = case
             when coalesce(p_store_owner, false) and u.profile_completed_at is null and u.platform_role = 'customer'
               then 'store_owner'::public.platform_role
             else u.platform_role
           end,
           profile_completed_at = coalesce(u.profile_completed_at, now())
     where u.id = p_user_id and u.deleted_at is null
    returning u.*;
end;
$$;

-- The old signature (still used by a deployment running older code) also marks the step as done.
create or replace function public.complete_profile(
  p_user_id uuid,
  p_name text,
  p_phone text,
  p_placeholder_names text[]
) returns setof public.users
language sql
security definer
set search_path = ''
as $$
  select * from public.complete_profile(p_user_id, p_name, p_phone, p_placeholder_names, false);
$$;

revoke all on function public.complete_profile(uuid, text, text, text[], boolean) from public, anon, authenticated;
grant execute on function public.complete_profile(uuid, text, text, text[], boolean) to service_role;
revoke all on function public.complete_profile(uuid, text, text, text[]) from public, anon, authenticated;
grant execute on function public.complete_profile(uuid, text, text, text[]) to service_role;
