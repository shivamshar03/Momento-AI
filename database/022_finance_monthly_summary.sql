begin;
create function public.memento_finance_monthly_summary(p_start date, p_end date)
returns table(currency text, kind text, total_minor text)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_start is null or p_end is null or p_start <> date_trunc('month',p_start)::date or p_end <> (p_start + interval '1 month')::date then
    raise exception 'Expected a calendar month' using errcode='22023';
  end if;
  return query select t.currency,t.kind,sum(t.amount_minor)::text from public.finance_transactions t
    where t.owner=(select auth.uid()) and t.transaction_date >= p_start and t.transaction_date < p_end
    group by t.currency,t.kind order by t.currency,t.kind;
end; $$;
revoke all on function public.memento_finance_monthly_summary(date,date) from public,anon;
grant execute on function public.memento_finance_monthly_summary(date,date) to authenticated;
commit;
