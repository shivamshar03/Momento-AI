begin;
create table public.goal_progress_history (
  id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
  goal_id uuid not null, target integer not null, progress integer not null, unit text not null, completed boolean not null,
  recorded_at timestamptz not null default now(),
  foreign key(goal_id,owner) references public.goals(id,owner) on delete cascade
);
create index goal_progress_history_owner_goal on public.goal_progress_history(owner,goal_id,recorded_at desc,id desc);
alter table public.goal_progress_history enable row level security;
revoke all on public.goal_progress_history from public,anon,authenticated;
grant select on public.goal_progress_history to authenticated;
create policy goal_progress_history_owner on public.goal_progress_history for select to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false)));
create function public.memento_record_goal_progress() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' or (old.target,old.progress,old.unit,old.completed) is distinct from (new.target,new.progress,new.unit,new.completed) then
    insert into public.goal_progress_history(owner,goal_id,target,progress,unit,completed) values(new.owner,new.id,new.target,new.progress,new.unit,new.completed);
  end if;
  return new;
end;
$$;
revoke all on function public.memento_record_goal_progress() from public,anon,authenticated;
create trigger record_goal_progress after insert or update on public.goals for each row execute function public.memento_record_goal_progress();
commit;
