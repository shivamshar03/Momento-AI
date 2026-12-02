-- Search remains under the caller's RLS policies; apply after 007.
begin;
create function public.memento_search_ai_memories(p_query text, p_offset integer, p_limit integer)
returns table(id uuid, title text, content text, category text, provenance text, confidence text, importance smallint, include_in_ai boolean, created timestamptz, updated timestamptz)
language sql stable security invoker set search_path = '' as $$
  select m.id,m.title,m.content,m.category,m.provenance,m.confidence,m.importance,m.include_in_ai,m.created,m.updated
  from public.ai_memories m
  where length(coalesce(p_query, '')) <= 120 and (
    coalesce(p_query, '') = '' or strpos(lower(m.title), lower(p_query)) > 0
    or strpos(lower(m.content), lower(p_query)) > 0 or strpos(lower(m.category), lower(p_query)) > 0
    or strpos(lower(m.provenance), lower(p_query)) > 0
  )
  order by m.updated desc,m.id asc
  limit least(greatest(coalesce(p_limit, 21), 1), 51)
  offset least(greatest(coalesce(p_offset, 0), 0), 200000);
$$;
revoke all on function public.memento_search_ai_memories(text, integer, integer) from public, anon;
grant execute on function public.memento_search_ai_memories(text, integer, integer) to authenticated;
commit;
