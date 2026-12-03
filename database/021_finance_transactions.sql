begin;
create table public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  kind text not null check(kind in ('income','expense')),
  description text not null check(length(trim(description)) between 1 and 150),
  amount_minor bigint not null check(amount_minor between 1 and 999999999999),
  currency text not null check(currency in ('INR','USD','EUR','GBP')),
  category text not null check(length(trim(category)) between 1 and 100),
  transaction_date date not null,
  notes text not null default '' check(length(notes) <= 2000),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index finance_transactions_owner_date on public.finance_transactions(owner,transaction_date desc,id desc);
alter table public.finance_transactions enable row level security;
revoke all on public.finance_transactions from public,anon,authenticated;
grant select,insert,delete on public.finance_transactions to authenticated;
grant update(kind,description,amount_minor,currency,category,transaction_date,notes,updated) on public.finance_transactions to authenticated;
create policy finance_owner on public.finance_transactions to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy finance_write_update on public.finance_transactions as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy finance_write_delete on public.finance_transactions as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
