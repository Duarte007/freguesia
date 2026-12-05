-- Name and phone typed by the user in the app (first visit or Account page), saved in one transaction.
-- Store accounts linked to the user that still carry a placeholder name (email prefix) get the real
-- name, and accounts without a phone get this one. Names a store typed itself are never touched.
-- Backend only: the server calls it with the service role after checking the signed-in user.
create or replace function public.complete_profile(
  p_user_id uuid,
  p_name text,
  p_phone text,
  p_placeholder_names text[]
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
    update public.users
       set name = v_name, phone_e164 = p_phone
     where id = p_user_id and deleted_at is null
    returning *;
end;
$$;

revoke all on function public.complete_profile(uuid, text, text, text[]) from public, anon, authenticated;
grant execute on function public.complete_profile(uuid, text, text, text[]) to service_role;
