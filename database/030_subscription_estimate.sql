begin;
create function public.memento_subscription_monthly_estimate()
returns table(currency text, monthly_minor text, subscription_count bigint)
language sql stable security invoker set search_path = '' as $$
  select s.currency, round(sum(s.amount_minor::numeric * case s.frequency when 'weekly' then 52 when 'monthly' then 12 else 1 end) / 12)::text, count(*)
  from public.subscriptions s where s.owner=(select auth.uid()) and not s.cancelled
  group by s.currency order by s.currency;
$$;
revoke all on function public.memento_subscription_monthly_estimate() from public,anon;
grant execute on function public.memento_subscription_monthly_estimate() to authenticated;
commit;
