begin;
create table public.goal_habits (
  owner uuid not null references auth.users on delete cascade, goal_id uuid not null, habit_id uuid not null,
  created timestamptz not null default now(), primary key(owner,goal_id,habit_id),
  foreign key(goal_id,owner) references public.goals(id,owner) on delete cascade,
  foreign key(habit_id,owner) references public.habits(id,owner) on delete cascade
);
create index goal_habits_owner_habit on public.goal_habits(owner,habit_id);
alter table public.goal_habits enable row level security;
revoke all on public.goal_habits from public,anon,authenticated;
grant select,insert,delete on public.goal_habits to authenticated;
create policy goal_habits_owner on public.goal_habits to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy goal_habits_write_delete on public.goal_habits as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
