begin;
create unique index people_id_owner on public.people(id,owner);
create table public.people_interactions (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  person_id uuid not null,
  occurred_at timestamptz not null,
  kind text not null check(length(trim(kind)) between 1 and 80),
  notes text not null default '' check(length(notes) <= 4000),
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  foreign key(person_id,owner) references public.people(id,owner) on delete cascade
);
create index people_interactions_owner_person_time on public.people_interactions(owner,person_id,occurred_at desc,id asc);
alter table public.people_interactions enable row level security;
revoke all on public.people_interactions from public,anon,authenticated;
grant select,insert,delete on public.people_interactions to authenticated;
grant update(occurred_at,kind,notes,updated) on public.people_interactions to authenticated;
create policy people_interaction_owner on public.people_interactions to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy people_interaction_write_update on public.people_interactions as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy people_interaction_write_delete on public.people_interactions as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
