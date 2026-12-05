-- Phase 5: super admin console. Role changes, store suspension and impersonation go through
-- security definer functions that check the caller is a super admin and write an audit entry.

alter table public.stores add column if not exists suspended_reason text;
alter table public.stores add column if not exists suspended_at timestamptz;

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references public.users(id),
  action text not null check (action in ('user.role_changed', 'store.suspended', 'store.reactivated', 'impersonation.started')),
  target_type text not null check (target_type in ('user', 'store')),
  target_id uuid not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index admin_audit_log_created_idx on public.admin_audit_log(created_at desc);
create index admin_audit_log_target_idx on public.admin_audit_log(target_id, created_at desc);
alter table public.admin_audit_log enable row level security;
create policy admin_audit_log_select on public.admin_audit_log for select to authenticated
  using (private.is_super_admin());
revoke all on public.admin_audit_log from anon;
revoke insert, update, delete on public.admin_audit_log from authenticated;

create or replace function private.assert_super_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id();
begin
  if v_user is null or not private.is_super_admin() then
    raise exception 'só o super admin pode fazer isso' using errcode = '42501';
  end if;
  return v_user;
end $$;

-- Changes a user's platform role. The app mirrors the new role to Clerk afterwards.
create or replace function public.admin_set_user_role(p_user_id uuid, p_role public.platform_role, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.assert_super_admin();
  v_old public.platform_role;
begin
  if p_user_id = v_admin then
    raise exception 'Você não pode mudar o seu próprio papel.';
  end if;
  select platform_role into v_old from public.users where id = p_user_id and deleted_at is null for update;
  if v_old is null then
    raise exception 'Usuário não encontrado.';
  end if;
  if v_old = p_role then
    return;
  end if;
  if p_role = 'customer' and exists (select 1 from public.stores where owner_user_id = p_user_id and deleted_at is null) then
    raise exception 'Este usuário é dono de loja. Suspenda ou transfira as lojas antes de tirar o papel de dono.';
  end if;
  update public.users set platform_role = p_role where id = p_user_id;
  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, details)
  values (v_admin, 'user.role_changed', 'user', p_user_id,
    jsonb_build_object('from', v_old, 'to', p_role, 'reason', nullif(trim(coalesce(p_reason, '')), '')));
end $$;

-- Suspends (with a reason the owner sees) or reactivates a store.
create or replace function public.admin_set_store_status(p_store_id uuid, p_status public.store_status, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.assert_super_admin();
  v_old public.store_status;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  select status into v_old from public.stores where id = p_store_id and deleted_at is null for update;
  if v_old is null then
    raise exception 'Loja não encontrada.';
  end if;
  if p_status = 'suspended' and v_reason is null then
    raise exception 'Informe o motivo da suspensão. A dona da loja vai ver.';
  end if;
  if length(v_reason) > 500 then
    raise exception 'Motivo muito longo (até 500 caracteres).';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.stores set status = p_status,
    suspended_reason = case when p_status = 'suspended' then v_reason end,
    suspended_at = case when p_status = 'suspended' then now() end
  where id = p_store_id;
  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, details)
  values (v_admin, case when p_status = 'suspended' then 'store.suspended' else 'store.reactivated' end, 'store', p_store_id,
    jsonb_build_object('reason', v_reason));
end $$;

-- Records that the admin started viewing the app as this user (Clerk impersonation).
create or replace function public.admin_log_impersonation(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.assert_super_admin();
begin
  if not exists (select 1 from public.users where id = p_user_id and deleted_at is null) then
    raise exception 'Usuário não encontrado.';
  end if;
  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id)
  values (v_admin, 'impersonation.started', 'user', p_user_id);
end $$;

-- Platform numbers for the admin home.
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_since timestamptz := now() - interval '30 days';
  v jsonb;
begin
  perform private.assert_super_admin();
  select jsonb_build_object(
    'users', (select count(*) from public.users where deleted_at is null),
    'store_owners', (select count(*) from public.users where deleted_at is null and platform_role = 'store_owner'),
    'new_users_30d', (select count(*) from public.users where deleted_at is null and created_at >= v_since),
    'stores_active', (select count(*) from public.stores where deleted_at is null and status = 'active'),
    'stores_suspended', (select count(*) from public.stores where deleted_at is null and status = 'suspended'),
    'sales_30d', (select count(*) from public.orders where status = 'confirmed' and ordered_at >= v_since),
    'sales_30d_cents', (select coalesce(sum(total_cents), 0) from public.orders where status = 'confirmed' and ordered_at >= v_since),
    'app_orders_30d', (select count(*) from public.orders where source = 'customer' and created_at >= v_since),
    'open_invoices_cents', (select coalesce(sum(total_cents - paid_cents), 0) from public.invoices where status in ('open', 'payment_reported', 'partially_paid', 'overdue'))
  ) into v;
  return v;
end $$;

-- User search for the admin (name or email, accent-insensitive).
create or replace function public.admin_search_users(p_query text default null, p_limit int default 50)
returns table (id uuid, name text, email text, platform_role public.platform_role, created_at timestamptz, stores_count int)
language plpgsql stable security definer set search_path = '' as $$
declare v_q text := private.normalize(trim(coalesce(p_query, '')));
begin
  perform private.assert_super_admin();
  return query
    select u.id, u.name, u.email, u.platform_role, u.created_at,
      (select count(*)::int from public.stores s where s.owner_user_id = u.id and s.deleted_at is null)
    from public.users u
    where u.deleted_at is null
      and (v_q = '' or strpos(private.normalize(u.name), v_q) > 0 or strpos(private.normalize(coalesce(u.email, '')), v_q) > 0)
    order by u.created_at desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

-- A suspended store keeps billing (invoices, payments, cash) so existing debts can be settled,
-- but takes no new sales or orders and its menu and customer list are frozen.
create or replace function private.assert_store_active() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
begin
  -- backend jobs (service role) and migrations are not blocked
  if v_role <> 'authenticated' then
    return new;
  end if;
  if tg_table_name = 'orders' and tg_op = 'UPDATE' then
    -- only accepting a pending app order counts as a new sale (fields read in a nested block:
    -- plpgsql resolves record fields even when an earlier condition is false)
    if not (old.status = 'pending' and new.status = 'confirmed') then
      return new;
    end if;
  end if;
  if exists (select 1 from public.stores where id = new.store_id and status = 'suspended') then
    raise exception 'Esta loja está suspensa. Fale com o suporte do Freguesia.';
  end if;
  return new;
end $$;

create or replace trigger orders_store_active before insert or update of status on public.orders
  for each row execute function private.assert_store_active();
create or replace trigger products_store_active before insert or update on public.products
  for each row execute function private.assert_store_active();
create or replace trigger product_categories_store_active before insert or update on public.product_categories
  for each row execute function private.assert_store_active();
create or replace trigger product_variants_store_active before insert or update on public.product_variants
  for each row execute function private.assert_store_active();
create or replace trigger store_customers_store_active before insert on public.store_customers
  for each row execute function private.assert_store_active();

revoke execute on function public.admin_set_user_role(uuid, public.platform_role, text),
  public.admin_set_store_status(uuid, public.store_status, text), public.admin_log_impersonation(uuid),
  public.admin_overview(), public.admin_search_users(text, int) from public, anon;
grant execute on function public.admin_set_user_role(uuid, public.platform_role, text),
  public.admin_set_store_status(uuid, public.store_status, text), public.admin_log_impersonation(uuid),
  public.admin_overview(), public.admin_search_users(text, int) to authenticated;
