-- Review fixes for the admin console.

-- 1. The suspension reason is for the owner and the admins only. stores rows are readable by the
--    store's customers, so the reason moves to its own table (stores.suspended_reason/_at stay unused).
create table public.store_suspensions (
  store_id uuid primary key references public.stores(id),
  reason text not null check (length(reason) between 1 and 500),
  suspended_by uuid not null references public.users(id),
  suspended_at timestamptz not null default now(),
  lifted_at timestamptz
);
alter table public.store_suspensions enable row level security;
create policy store_suspensions_select on public.store_suspensions for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin());
revoke all on public.store_suspensions from anon;
revoke insert, update, delete on public.store_suspensions from authenticated;

update public.stores set suspended_reason = null, suspended_at = null where suspended_reason is not null or suspended_at is not null;
comment on column public.stores.suspended_reason is 'unused: see public.store_suspensions';
comment on column public.stores.suspended_at is 'unused: see public.store_suspensions';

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
  update public.stores set status = p_status where id = p_store_id;
  if p_status = 'suspended' then
    insert into public.store_suspensions (store_id, reason, suspended_by, suspended_at, lifted_at)
    values (p_store_id, v_reason, v_admin, now(), null)
    on conflict (store_id) do update set reason = excluded.reason, suspended_by = excluded.suspended_by,
      suspended_at = excluded.suspended_at, lifted_at = null;
  else
    update public.store_suspensions set lifted_at = now() where store_id = p_store_id;
  end if;
  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, details)
  values (v_admin, case when p_status = 'suspended' then 'store.suspended' else 'store.reactivated' end, 'store', p_store_id,
    jsonb_build_object('reason', v_reason));
end $$;

-- 2. Clearer message: a suspended store still counts (only removing the store unblocks it).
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
    raise exception 'Este usuário ainda tem loja (mesmo suspensa) e continua como dono enquanto ela existir.';
  end if;
  update public.users set platform_role = p_role where id = p_user_id;
  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, details)
  values (v_admin, 'user.role_changed', 'user', p_user_id,
    jsonb_build_object('from', v_old, 'to', p_role, 'reason', nullif(trim(coalesce(p_reason, '')), '')));
end $$;

-- 3. Platform numbers leave out deleted stores.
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
    'sales_30d', (select count(*) from public.orders o join public.stores s on s.id = o.store_id and s.deleted_at is null
      where o.status = 'confirmed' and o.ordered_at >= v_since),
    'sales_30d_cents', (select coalesce(sum(o.total_cents), 0) from public.orders o join public.stores s on s.id = o.store_id and s.deleted_at is null
      where o.status = 'confirmed' and o.ordered_at >= v_since),
    'app_orders_30d', (select count(*) from public.orders o join public.stores s on s.id = o.store_id and s.deleted_at is null
      where o.source = 'customer' and o.created_at >= v_since),
    'open_invoices_cents', (select coalesce(sum(i.total_cents - i.paid_cents), 0) from public.invoices i
      join public.stores s on s.id = i.store_id and s.deleted_at is null
      where i.status in ('open', 'payment_reported', 'partially_paid', 'overdue'))
  ) into v;
  return v;
end $$;
