begin;
create table public.inventory_loans (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  memory_id uuid not null,
  direction text not null check(direction in ('lent','borrowed')),
  person text not null check(length(trim(person)) between 1 and 150),
  loan_date date not null,
  due_date date check(due_date is null or due_date >= loan_date),
  returned boolean not null default false,
  notes text not null default '' check(length(notes) <= 2000),
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  foreign key(memory_id,owner) references public.inventory_details(memory_id,owner) on delete cascade
);
create index inventory_loans_owner_item on public.inventory_loans(owner,memory_id,created desc);
alter table public.inventory_loans enable row level security;
revoke all on public.inventory_loans from public,anon,authenticated;
grant select,insert,delete on public.inventory_loans to authenticated;
grant update(direction,person,loan_date,due_date,returned,notes,updated) on public.inventory_loans to authenticated;
create policy inventory_loans_owner on public.inventory_loans to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy inventory_loans_write_update on public.inventory_loans as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy inventory_loans_write_delete on public.inventory_loans as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
