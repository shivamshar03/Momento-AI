begin;
create table public.finance_budgets (
  owner uuid not null references auth.users on delete cascade,
  month date not null check(month = date_trunc('month',month)::date),
  currency text not null check(currency in ('INR','USD','EUR','GBP')),
  limit_minor bigint not null check(limit_minor between 1 and 999999999999),
  updated timestamptz not null default now(), primary key(owner,month,currency)
);
alter table public.finance_budgets enable row level security;
revoke all on public.finance_budgets from public,anon,authenticated;
grant select,insert,delete on public.finance_budgets to authenticated;
grant update(limit_minor,updated) on public.finance_budgets to authenticated;
create policy finance_budget_owner on public.finance_budgets to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy finance_budget_update on public.finance_budgets as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy finance_budget_delete on public.finance_budgets as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
