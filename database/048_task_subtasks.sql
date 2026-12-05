begin;
create unique index tasks_id_owner on public.tasks(id,owner);
create table public.task_subtasks (
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade, task_id uuid not null,
 title text not null check(length(trim(title)) between 1 and 150), done boolean not null default false,
 created timestamptz not null default now(), updated timestamptz not null default now(),
 foreign key(task_id,owner) references public.tasks(id,owner) on delete cascade
);
create index task_subtasks_owner_task on public.task_subtasks(owner,task_id,created,id);
alter table public.task_subtasks enable row level security;
revoke all on public.task_subtasks from public,anon,authenticated;
grant select,insert,delete on public.task_subtasks to authenticated;
grant update(title,done,updated) on public.task_subtasks to authenticated;
create policy task_subtasks_owner on public.task_subtasks to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy task_subtasks_update on public.task_subtasks as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy task_subtasks_delete on public.task_subtasks as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
