-- The user's language (app, emails, push). 'pt' (Brazilian Portuguese) is the default.
alter table public.users add column if not exists locale text not null default 'pt';
do $$ begin
  alter table public.users add constraint users_locale_check check (locale in ('pt', 'en'));
exception when duplicate_object then null;
end $$;
