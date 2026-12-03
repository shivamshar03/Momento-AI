begin;
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 150),
  entry_date date not null,
  content text not null check(length(trim(content)) between 1 and 20000),
  mood text not null default '' check(mood in ('','great','good','neutral','low','difficult')),
  created timestamptz not null default now(), updated timestamptz not null default now()
);
create index journal_owner_date on public.journal_entries(owner,entry_date desc,id desc);
alter table public.journal_entries enable row level security;
revoke all on public.journal_entries from public,anon,authenticated;
grant select,insert,delete on public.journal_entries to authenticated;
grant update(title,entry_date,content,mood,updated) on public.journal_entries to authenticated;
create policy journal_owner on public.journal_entries to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy journal_write_update on public.journal_entries as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy journal_write_delete on public.journal_entries as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
