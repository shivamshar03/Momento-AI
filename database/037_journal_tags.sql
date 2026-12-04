begin;
create unique index journal_entries_id_owner on public.journal_entries(id,owner);
create table public.journal_tags (
  owner uuid not null references auth.users on delete cascade,
  entry_id uuid not null,
  label text not null check(length(trim(label)) >= 1 and length(label) <= 40),
  created timestamptz not null default now(), primary key(owner,entry_id,label),
  foreign key(entry_id,owner) references public.journal_entries(id,owner) on delete cascade
);
create index journal_tags_owner_entry on public.journal_tags(owner,entry_id,label);
alter table public.journal_tags enable row level security;
revoke all on public.journal_tags from public,anon,authenticated;
grant select,insert,delete on public.journal_tags to authenticated;
create policy journal_tags_owner on public.journal_tags to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy journal_tags_write_delete on public.journal_tags as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
