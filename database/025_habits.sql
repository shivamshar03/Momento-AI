begin;
create table public.habits (
  id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 150),
  notes text not null default '' check(length(notes) <= 2000), archived boolean not null default false,
  created timestamptz not null default now(), updated timestamptz not null default now(), unique(id,owner)
);
create table public.habit_checkins (
  habit_id uuid not null, owner uuid not null references auth.users on delete cascade, day date not null,
  created timestamptz not null default now(), primary key(owner,habit_id,day),
  foreign key(habit_id,owner) references public.habits(id,owner) on delete cascade
);
create index habits_owner_updated on public.habits(owner,updated desc,id desc);
create index habit_checkins_owner_day on public.habit_checkins(owner,day,habit_id);
alter table public.habits enable row level security;
alter table public.habit_checkins enable row level security;
revoke all on public.habits,public.habit_checkins from public,anon,authenticated;
grant select,insert,delete on public.habits,public.habit_checkins to authenticated;
grant update(title,notes,archived,updated) on public.habits to authenticated;
create policy habits_owner on public.habits to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy habits_write_update on public.habits as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy habits_write_delete on public.habits as restrictive for delete to authenticated using((select public.memento_access(true)));
create policy habit_checkins_owner on public.habit_checkins to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy habit_checkins_write_delete on public.habit_checkins as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
