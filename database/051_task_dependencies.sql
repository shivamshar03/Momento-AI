begin;
create table public.task_dependencies (
 owner uuid not null references auth.users on delete cascade, task_id uuid not null, depends_on uuid not null, created timestamptz not null default now(),
 primary key(owner,task_id,depends_on), check(task_id <> depends_on),
 foreign key(task_id,owner) references public.tasks(id,owner) on delete cascade,
 foreign key(depends_on,owner) references public.tasks(id,owner) on delete cascade
);
create index task_dependencies_reverse on public.task_dependencies(owner,depends_on);
alter table public.task_dependencies enable row level security;
revoke all on public.task_dependencies from public,anon,authenticated;
grant select,delete on public.task_dependencies to authenticated;
create policy task_dependencies_owner on public.task_dependencies to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false)));
create policy task_dependencies_delete on public.task_dependencies as restrictive for delete to authenticated using((select public.memento_access(true)));
create function public.memento_add_task_dependency(p_task uuid,p_depends_on uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := (select auth.uid());
begin
 if uid is null or not (select public.memento_access(true)) then raise exception 'Write access required' using errcode='42501'; end if;
 if p_task is null or p_depends_on is null or p_task=p_depends_on then raise exception 'A task cannot depend on itself' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 if not exists(select 1 from public.tasks t where t.owner=uid and t.id=p_task) or not exists(select 1 from public.tasks t where t.owner=uid and t.id=p_depends_on) then raise exception 'Task not found' using errcode='P0002'; end if;
 if exists(with recursive reachable(id) as (select p_depends_on union select d.depends_on from public.task_dependencies d join reachable r on d.task_id=r.id where d.owner=uid) select 1 from reachable where id=p_task) then raise exception 'Dependency would create a cycle' using errcode='23514'; end if;
 insert into public.task_dependencies(owner,task_id,depends_on) values(uid,p_task,p_depends_on);
end;
$$;
revoke all on function public.memento_add_task_dependency(uuid,uuid) from public,anon;
grant execute on function public.memento_add_task_dependency(uuid,uuid) to authenticated;
commit;
