begin;
create table public.people (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 150),
  relationship text not null default '' check(length(relationship) <= 120),
  email text not null default '' check(length(email) <= 254),
  phone text not null default '' check(length(phone) <= 80),
  birthday date,
  notes text not null default '' check(length(notes) <= 4000),
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index people_owner_updated on public.people(owner,updated desc,id asc);
alter table public.people enable row level security;
revoke all on public.people from public,anon,authenticated;
grant select,insert,delete on public.people to authenticated;
grant update(name,relationship,email,phone,birthday,notes,updated) on public.people to authenticated;
create policy people_owner on public.people to authenticated
  using(owner=(select auth.uid()) and (select public.memento_access(false)))
  with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy people_write_update on public.people as restrictive for update to authenticated
  using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy people_write_delete on public.people as restrictive for delete to authenticated
  using((select public.memento_access(true)));
commit;
