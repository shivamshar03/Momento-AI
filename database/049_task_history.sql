begin;
create table public.task_history (
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade, task_id uuid not null,
 title text not null, notes text not null, status text not null, priority text not null, due_date date, recorded_at timestamptz not null default now(),
 foreign key(task_id,owner) references public.tasks(id,owner) on delete cascade
);
create index task_history_owner_task on public.task_history(owner,task_id,recorded_at desc,id desc);
alter table public.task_history enable row level security;
revoke all on public.task_history from public,anon,authenticated;
grant select on public.task_history to authenticated;
create policy task_history_owner on public.task_history for select to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false)));
create function public.memento_record_task_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or (old.title,old.notes,old.status,old.priority,old.due_date) is distinct from (new.title,new.notes,new.status,new.priority,new.due_date) then
  insert into public.task_history(owner,task_id,title,notes,status,priority,due_date) values(new.owner,new.id,new.title,new.notes,new.status,new.priority,new.due_date);
 end if;
 return new;
end;
$$;
revoke all on function public.memento_record_task_history() from public,anon,authenticated;
create trigger record_task_history after insert or update on public.tasks for each row execute function public.memento_record_task_history();
commit;
