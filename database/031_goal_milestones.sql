begin;
create unique index goals_id_owner on public.goals(id,owner);
create table public.goal_milestones (
  id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
  goal_id uuid not null, title text not null check(length(trim(title)) between 1 and 150),
  completed boolean not null default false, created timestamptz not null default now(), updated timestamptz not null default now(),
  foreign key(goal_id,owner) references public.goals(id,owner) on delete cascade
);
create index milestones_owner_goal on public.goal_milestones(owner,goal_id,created,id);
alter table public.goal_milestones enable row level security;
revoke all on public.goal_milestones from public,anon,authenticated;
grant select,insert,delete on public.goal_milestones to authenticated;
grant update(title,completed,updated) on public.goal_milestones to authenticated;
create policy milestones_owner on public.goal_milestones to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy milestones_write_update on public.goal_milestones as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy milestones_write_delete on public.goal_milestones as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
