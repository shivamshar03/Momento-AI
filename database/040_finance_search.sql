begin;
create function public.memento_search_finance(p_query text,p_kind text,p_currency text,p_from date,p_to date,p_offset integer,p_limit integer)
returns table(id uuid,kind text,description text,amount_minor bigint,currency text,category text,transaction_date date,notes text,created timestamptz,updated timestamptz)
language sql stable security invoker set search_path='' as $$
  select f.id,f.kind,f.description,f.amount_minor,f.currency,f.category,f.transaction_date,f.notes,f.created,f.updated
  from public.finance_transactions f
  where f.owner=(select auth.uid()) and length(coalesce(p_query,'')) between 1 and 120
    and coalesce(p_kind,'') in ('','income','expense') and coalesce(p_currency,'') in ('','INR','USD','EUR','GBP')
    and (coalesce(p_kind,'')='' or f.kind=p_kind) and (coalesce(p_currency,'')='' or f.currency=p_currency)
    and (p_from is null or f.transaction_date>=p_from) and (p_to is null or f.transaction_date<=p_to)
    and (p_from is null or p_to is null or p_from<=p_to)
    and (strpos(lower(f.description),lower(p_query))>0 or strpos(lower(f.category),lower(p_query))>0 or strpos(lower(f.notes),lower(p_query))>0)
  order by f.transaction_date desc,f.id desc
  limit least(greatest(coalesce(p_limit,26),1),26) offset least(greatest(coalesce(p_offset,0),0),250000);
$$;
revoke all on function public.memento_search_finance(text,text,text,date,date,integer,integer) from public,anon;
grant execute on function public.memento_search_finance(text,text,text,date,date,integer,integer) to authenticated;
commit;
