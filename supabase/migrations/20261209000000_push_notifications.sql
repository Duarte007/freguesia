-- Phase 4: web push subscriptions (one per device) and the customer's email preference.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id),
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using (user_id = private.current_user_id());
create policy push_subscriptions_delete on public.push_subscriptions for delete to authenticated
  using (user_id = private.current_user_id());
revoke all on public.push_subscriptions from anon;
revoke insert, update on public.push_subscriptions from authenticated;

-- Saves this device's subscription for the current user. An endpoint belongs to one browser, so
-- it moves to whoever signed in last on that device.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id();
begin
  if v_user is null then
    raise exception 'entre na sua conta' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then
    raise exception 'inscrição inválida' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_user, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    user_agent = excluded.user_agent, created_at = now();
end $$;

-- Turns the store emails on or off for every store where the user is a customer.
create or replace function public.set_my_email_notifications(p_enabled boolean) returns void
language sql security definer set search_path = '' as $$
  update public.store_customers set notify_email = p_enabled
  where user_id = private.current_user_id() and deleted_at is null
$$;

-- true when the stores may email the user (customers read store_customers only through functions)
create or replace function public.my_email_notifications() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(bool_or(notify_email), true) from public.store_customers
  where user_id = private.current_user_id() and deleted_at is null
$$;

revoke execute on function public.save_push_subscription(text, text, text, text), public.set_my_email_notifications(boolean),
  public.my_email_notifications() from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text), public.set_my_email_notifications(boolean),
  public.my_email_notifications() to authenticated;
