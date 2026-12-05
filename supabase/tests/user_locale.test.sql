-- users.locale: Portuguese by default, only supported languages.
begin;
select plan(3);
insert into public.users (id, clerk_user_id, name) values ('00000000-0000-0000-0000-000000000001', 'user_a', 'A');
select is((select locale from public.users where clerk_user_id = 'user_a'), 'pt', 'defaults to pt');
select lives_ok($$ update public.users set locale = 'en' where clerk_user_id = 'user_a' $$, 'accepts en');
select throws_ok($$ update public.users set locale = 'fr' where clerk_user_id = 'user_a' $$, '23514', null, 'rejects unsupported languages');
select * from finish();
rollback;
