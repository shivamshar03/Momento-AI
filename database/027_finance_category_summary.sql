begin;
create function public.memento_finance_category_summary(p_start date, p_end date)
returns table(currency text, category text, total_minor text, is_other boolean)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_start is null or p_end is null or p_start <> date_trunc('month',p_start)::date or p_end <> (p_start + interval '1 month')::date then
    raise exception 'Expected a calendar month' using errcode='22023';
  end if;
  return query with grouped as (
    select t.currency, t.category, sum(t.amount_minor) as amount from public.finance_transactions t
    where t.owner=(select auth.uid()) and t.kind='expense' and t.transaction_date >= p_start and t.transaction_date < p_end
    group by t.currency,t.category
  ), ranked as (
    select g.*, row_number() over (partition by g.currency order by g.amount desc,g.category collate "C") as rank from grouped g
  ), combined as (
    select r.currency, case when r.rank > 20 then '' else r.category end as category, sum(r.amount) as amount, r.rank > 20 as is_other
    from ranked r group by r.currency,case when r.rank > 20 then '' else r.category end,r.rank > 20
  ) select c.currency,c.category,c.amount::text,c.is_other from combined c order by c.currency,c.is_other,c.amount desc,c.category collate "C";
end; $$;
revoke all on function public.memento_finance_category_summary(date,date) from public,anon;
grant execute on function public.memento_finance_category_summary(date,date) to authenticated;
commit;
