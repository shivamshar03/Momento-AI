begin;
create function public.memento_filter_journal(p_query text, p_mood text, p_offset integer, p_limit integer)
returns table(id uuid,title text,entry_date date,content text,mood text,created timestamptz,updated timestamptz)
language sql stable security invoker set search_path = '' as $$
  select j.id,j.title,j.entry_date,j.content,j.mood,j.created,j.updated
  from public.journal_entries j
  where j.owner=(select auth.uid()) and length(coalesce(p_query,'')) <= 120
    and coalesce(p_mood,'') in ('','great','good','neutral','low','difficult')
    and (coalesce(p_mood,'') = '' or j.mood = p_mood)
    and (coalesce(p_query,'') = '' or strpos(lower(j.title),lower(p_query)) > 0 or strpos(lower(j.content),lower(p_query)) > 0)
  order by j.entry_date desc,j.id desc
  limit least(greatest(coalesce(p_limit,26),1),26)
  offset least(greatest(coalesce(p_offset,0),0),250000);
$$;
revoke all on function public.memento_filter_journal(text,text,integer,integer) from public,anon;
grant execute on function public.memento_filter_journal(text,text,integer,integer) to authenticated;
commit;
