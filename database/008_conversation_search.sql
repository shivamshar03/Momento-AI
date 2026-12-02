-- Run after 006. SECURITY INVOKER keeps the caller's RLS policies in force.
begin;
create function public.memento_search_conversations(p_query text, p_offset integer, p_limit integer)
returns table(id uuid, title text, created timestamptz, updated timestamptz)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.title, c.created, c.updated
  from public.ai_conversations c
  where length(coalesce(p_query, '')) <= 120 and (
    coalesce(p_query, '') = '' or strpos(lower(c.title), lower(p_query)) > 0 or exists (
      select 1 from public.ai_conversation_turns t
      where t.conversation_id = c.id and t.owner = c.owner
        and (strpos(lower(t.question), lower(p_query)) > 0 or strpos(lower(t.answer), lower(p_query)) > 0)
    )
  )
  order by c.updated desc, c.id asc
  limit least(greatest(coalesce(p_limit, 21), 1), 51)
  offset least(greatest(coalesce(p_offset, 0), 0), 200000);
$$;
revoke all on function public.memento_search_conversations(text, integer, integer) from public, anon;
grant execute on function public.memento_search_conversations(text, integer, integer) to authenticated;
commit;
