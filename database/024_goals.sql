begin;
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 150),
  description text not null default '' check(length(description) <= 2000),
  target integer not null check(target between 1 and 1000000000),
  progress integer not null default 0 check(progress between 0 and 1000000000),
  unit text not null default '' check(length(unit) <= 40),
  target_date date,
  completed boolean not null default false,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index goals_owner_updated on public.goals(owner,updated desc,id desc);
alter table public.goals enable row level security;
revoke all on public.goals from public,anon,authenticated;
grant select,insert,delete on public.goals to authenticated;
grant update(title,description,target,progress,unit,target_date,completed,updated) on public.goals to authenticated;
create policy goals_owner on public.goals to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy goals_write_update on public.goals as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy goals_write_delete on public.goals as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
