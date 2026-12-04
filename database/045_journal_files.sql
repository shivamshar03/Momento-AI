begin;
create table public.journal_file_links (
  owner uuid not null references auth.users on delete cascade, entry_id uuid not null, file_id uuid not null,
  created timestamptz not null default now(), primary key(owner,entry_id,file_id),
  foreign key(entry_id,owner) references public.journal_entries(id,owner) on delete cascade,
  foreign key(file_id,owner) references public.memories(id,owner) on delete cascade
);
create index journal_file_owner_file on public.journal_file_links(owner,file_id);
alter table public.journal_file_links enable row level security;
revoke all on public.journal_file_links from public,anon,authenticated;
grant select,insert,delete on public.journal_file_links to authenticated;
create policy journal_file_owner on public.journal_file_links to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)) and exists(select 1 from public.memories m where m.id=public.journal_file_links.file_id and m.owner=public.journal_file_links.owner and m.kind='File'));
create policy journal_file_write_delete on public.journal_file_links as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
