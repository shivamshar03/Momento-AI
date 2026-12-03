begin;
create function public.memento_journal_calendar_counts(p_start date,p_end date)
returns table(day text,entry_count bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
  if p_start is null or p_end is null or p_start <> date_trunc('month',p_start)::date or p_end <> (p_start + interval '1 month')::date then
    raise exception 'Expected a calendar month' using errcode='22023';
  end if;
  return query select j.entry_date::text,count(*) from public.journal_entries j
    where j.owner=(select auth.uid()) and j.entry_date >= p_start and j.entry_date < p_end
    group by j.entry_date order by j.entry_date;
end; $$;
revoke all on function public.memento_journal_calendar_counts(date,date) from public,anon;
grant execute on function public.memento_journal_calendar_counts(date,date) to authenticated;
commit;
