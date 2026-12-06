-- Product photos: the row keeps only a path inside the product's own folder, and only store members set it.
begin;
select plan(8);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro dono', 'store_owner');

insert into public.stores (id, owner_user_id, slug, name, visibility) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Marmitas da Tia', 'public'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 'public');

insert into public.products (id, store_id, name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita'),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Produto do outro');
insert into public.product_variants (product_id, store_id, name, price_cents, is_default) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Único', 1500, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ===== Owner =====
select pg_temp.login('user_tia');
select lives_ok($$ update public.products
  set image_path = '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001/0b6f3c1e-2a4d-4c55-9a77-1f2e3d4c5b6a.webp'
  where id = '30000000-0000-0000-0000-000000000001' $$, 'owner sets a photo inside the product''s folder');
select throws_ok($$ update public.products set image_path = 'https://evil.example/pixel.png'
  where id = '30000000-0000-0000-0000-000000000001' $$, '23514', null, 'an outside URL is rejected');
select throws_ok($$ update public.products
  set image_path = '10000000-0000-0000-0000-000000000002/30000000-0000-0000-0000-000000000003/0b6f3c1e-2a4d-4c55.webp'
  where id = '30000000-0000-0000-0000-000000000001' $$, '23514', null, 'another store''s file is rejected');
select throws_ok($$ update public.products
  set image_path = '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001/../x.svg'
  where id = '30000000-0000-0000-0000-000000000001' $$, '23514', null, 'path tricks and other extensions are rejected');
select lives_ok($$ update public.products set image_path = null where id = '30000000-0000-0000-0000-000000000001' $$,
  'owner removes the photo');

-- the other owner cannot touch it (RLS hides the row: nothing changes)
select pg_temp.login('user_outro');
update public.products
  set image_path = '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001/aaaaaaaa-bbbb.jpg'
  where id = '30000000-0000-0000-0000-000000000001';
reset role;
select is((select image_path from public.products where id = '30000000-0000-0000-0000-000000000001'), null,
  'another store''s owner cannot set the photo');

-- ===== Storefront =====
update public.products
  set image_path = '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001/0b6f3c1e-2a4d.jpg'
  where id = '30000000-0000-0000-0000-000000000001';
set local role anon;
select set_config('request.jwt.claims', '', true);
select is(public.storefront('tia') -> 'products' -> 0 ->> 'image_path',
  '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001/0b6f3c1e-2a4d.jpg',
  'the storefront shows the photo path to visitors');
reset role;

set local role authenticated;
select pg_temp.login('user_ana');
select is((select count(*)::int from public.products where image_path is not null), 1, 'customers see the photo path too');

select * from finish();
rollback;
