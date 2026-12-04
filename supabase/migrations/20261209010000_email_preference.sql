-- The "store emails" switch belongs to the user, not to each store_customers row: stores the user
-- joins later (invite or first app order) start with the same choice.

alter table public.users add column if not exists notify_email boolean not null default true;

create or replace function public.set_my_email_notifications(p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id();
begin
  if v_user is null then
    raise exception 'entre na sua conta' using errcode = '42501';
  end if;
  update public.users set notify_email = p_enabled where id = v_user;
  update public.store_customers set notify_email = p_enabled where user_id = v_user and deleted_at is null;
end $$;

create or replace function public.my_email_notifications() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select notify_email from public.users where id = private.current_user_id()), true)
$$;

-- A store_customers row that gets linked to a user takes the user's preference.
create or replace function private.inherit_email_preference() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id) then
    select u.notify_email into new.notify_email from public.users u where u.id = new.user_id;
    new.notify_email := coalesce(new.notify_email, true);
  end if;
  return new;
end $$;

create or replace trigger store_customers_inherit_email
  before insert or update of user_id on public.store_customers
  for each row execute function private.inherit_email_preference();
