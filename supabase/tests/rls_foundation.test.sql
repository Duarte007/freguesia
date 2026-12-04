-- Testes de RLS da fundação: usuários e lojas.
begin;
select plan(14);

-- Dados de teste (como superusuário, sem RLS)
insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_cliente', 'Cliente', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_outro_dono', 'Outro dono', 'store_owner'),
  ('00000000-0000-0000-0000-000000000004', 'user_admin', 'Admin', 'super_admin');

insert into public.stores (id, owner_user_id, slug, name, visibility) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'marmitas-da-tia', 'Marmitas da Tia', 'customers_only'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 'lanches-publicos', 'Lanches', 'public');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

select is((select count(*)::int from public.store_members where store_id = '10000000-0000-0000-0000-000000000001' and role = 'owner'), 1,
  'quem cria a loja vira membro owner automaticamente');

set local role authenticated;

-- Dona da loja
select pg_temp.login('user_tia');
select is((select count(*)::int from public.users), 1, 'usuário comum só vê o próprio perfil');
select results_eq($$ select slug from public.stores order by slug $$, array['lanches-publicos', 'marmitas-da-tia'],
  'dona vê a própria loja (privada) e as lojas públicas');
select lives_ok($$ update public.stores set name = 'Marmitas da Tia Ana' where id = '10000000-0000-0000-0000-000000000001' $$,
  'dona edita a própria loja');
update public.stores set name = 'invadida' where id = '10000000-0000-0000-0000-000000000002';
select is((select name from public.stores where id = '10000000-0000-0000-0000-000000000002'), 'Lanches',
  'dona não edita loja de outro dono');
select throws_ok($$ update public.users set platform_role = 'super_admin' where clerk_user_id = 'user_tia' $$, '42501', null,
  'ninguém se promove a super admin');
select throws_ok($$ update public.stores set owner_user_id = '00000000-0000-0000-0000-000000000002' $$, '42501', null,
  'dono da loja não pode ser trocado pela API');
select lives_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000001', 'segunda-loja', 'Segunda loja') $$,
  'dona cria uma segunda loja (N lojas por dono)');

-- Cliente
select pg_temp.login('user_cliente');
select results_eq($$ select slug from public.stores $$, array['lanches-publicos'],
  'cliente só vê lojas públicas');
select throws_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000002', 'x', 'X') $$,
  '42501', null, 'cliente (sem role store_owner) não cria loja');
select is((select count(*)::int from public.store_members), 0, 'cliente não vê membros de lojas');
select throws_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000001', 'fake', 'Fake') $$,
  '42501', null, 'ninguém cria loja em nome de outra pessoa');

-- Super admin
select pg_temp.login('user_admin');
select is((select count(*)::int from public.stores), 3, 'super admin vê todas as lojas');

-- Anônimo
reset role;
set local role anon;
select pg_temp.login('');
select is((select count(*)::int from public.stores), 0, 'anônimo não vê nenhuma loja pela tabela');

select * from finish();
rollback;
