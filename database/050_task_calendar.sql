begin;
create index tasks_owner_due on public.tasks(owner,due_date,id) where due_date is not null;
create function public.memento_task_calendar_counts(p_start date,p_end date)
returns table(day text,task_count bigint) language plpgsql stable security invoker set search_path='' as $$
begin
 if p_start is null or p_end is null or p_start <> date_trunc('month',p_start)::date or p_end <> (p_start + interval '1 month')::date then raise exception 'Expected a calendar month' using errcode='22023'; end if;
 return query select t.due_date::text,count(*) from public.tasks t where t.owner=(select auth.uid()) and t.due_date >= p_start and t.due_date < p_end group by t.due_date order by t.due_date;
end;
$$;
revoke all on function public.memento_task_calendar_counts(date,date) from public,anon;
grant execute on function public.memento_task_calendar_counts(date,date) to authenticated;
commit;
