begin;
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 150),
  amount_minor bigint not null check(amount_minor between 1 and 999999999999),
  currency text not null check(currency in ('INR','USD','EUR','GBP')),
  frequency text not null check(frequency in ('weekly','monthly','yearly')),
  renewal_date date not null,
  cancelled boolean not null default false,
  notes text not null default '' check(length(notes) <= 2000),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index subscriptions_owner_renewal on public.subscriptions(owner,renewal_date,id);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from public,anon,authenticated;
grant select,insert,delete on public.subscriptions to authenticated;
grant update(name,amount_minor,currency,frequency,renewal_date,cancelled,notes,updated) on public.subscriptions to authenticated;
create policy subscriptions_owner on public.subscriptions to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy subscriptions_write_update on public.subscriptions as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy subscriptions_write_delete on public.subscriptions as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
