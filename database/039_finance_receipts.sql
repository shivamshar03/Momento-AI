begin;
create unique index finance_transactions_id_owner on public.finance_transactions(id,owner);
create table public.finance_receipt_links (
  owner uuid not null references auth.users on delete cascade,
  transaction_id uuid not null, file_id uuid not null, updated timestamptz not null default now(),
  primary key(owner,transaction_id),
  foreign key(transaction_id,owner) references public.finance_transactions(id,owner) on delete cascade,
  foreign key(file_id,owner) references public.memories(id,owner) on delete cascade
);
create index finance_receipt_owner_file on public.finance_receipt_links(owner,file_id);
alter table public.finance_receipt_links enable row level security;
revoke all on public.finance_receipt_links from public,anon,authenticated;
grant select,insert,delete on public.finance_receipt_links to authenticated;
grant update(file_id,updated) on public.finance_receipt_links to authenticated;
create policy finance_receipt_owner on public.finance_receipt_links to authenticated
  using(owner=(select auth.uid()) and (select public.memento_access(false)))
  with check(owner=(select auth.uid()) and (select public.memento_access(true)) and exists(select 1 from public.memories m where m.id=public.finance_receipt_links.file_id and m.owner=public.finance_receipt_links.owner and m.kind='File'));
create policy finance_receipt_update on public.finance_receipt_links as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy finance_receipt_delete on public.finance_receipt_links as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
