begin;
create function public.memento_finance_expense_trend(p_end date)
returns table(month text,currency text,total_minor text)
language plpgsql stable security invoker set search_path='' as $$
begin
  if p_end is null or p_end < '0002-01-01'::date or p_end <> date_trunc('month',p_end)::date then
    raise exception 'Expected a supported month boundary' using errcode='22023';
  end if;
  return query select to_char(t.transaction_date,'YYYY-MM'),t.currency,sum(t.amount_minor)::text
    from public.finance_transactions t where t.owner=(select auth.uid()) and t.kind='expense'
      and t.transaction_date >= (p_end - interval '6 months')::date and t.transaction_date < p_end
    group by to_char(t.transaction_date,'YYYY-MM'),t.currency order by 1,2;
end; $$;
revoke all on function public.memento_finance_expense_trend(date) from public,anon;
grant execute on function public.memento_finance_expense_trend(date) to authenticated;
commit;
