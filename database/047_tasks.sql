begin;
create table public.tasks (
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
 title text not null check(length(trim(title)) between 1 and 150), notes text not null default '' check(length(notes)<=2000),
 status text not null default 'todo' check(status in ('todo','in_progress','done')),
 priority text not null default 'medium' check(priority in ('low','medium','high')),
 due_date date, created timestamptz not null default now(), updated timestamptz not null default now()
);
create index tasks_owner_updated on public.tasks(owner,updated desc,id desc);
alter table public.tasks enable row level security;
revoke all on public.tasks from public,anon,authenticated;
grant select,insert,delete on public.tasks to authenticated;
grant update(title,notes,status,priority,due_date,updated) on public.tasks to authenticated;
create policy tasks_owner on public.tasks to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy tasks_update on public.tasks as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy tasks_delete on public.tasks as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
