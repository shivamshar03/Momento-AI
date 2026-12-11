begin;
create function public.memento_restore_ai_memory(p_id uuid,p_expected jsonb,p_expected_updated timestamptz,p_value jsonb)
returns table(id uuid,title text,content text,category text,provenance text,confidence text,importance smallint,include_in_ai boolean,created timestamptz,updated timestamptz)
language sql volatile security invoker set search_path='' as $$
 update public.ai_memories m set title=p_value->>'title',content=p_value->>'content',category=p_value->>'category',provenance=p_value->>'provenance',confidence=p_value->>'confidence',importance=(p_value->>'importance')::smallint,include_in_ai=(p_value->>'include_in_ai')::boolean,updated=clock_timestamp()
 where m.id=p_id and m.owner=(select auth.uid()) and m.updated=p_expected_updated
   and jsonb_build_object('title',m.title,'content',m.content,'category',m.category,'provenance',m.provenance,'confidence',m.confidence,'importance',m.importance,'include_in_ai',m.include_in_ai)=p_expected
 returning m.id,m.title,m.content,m.category,m.provenance,m.confidence,m.importance,m.include_in_ai,m.created,m.updated;
$$;
revoke all on function public.memento_restore_ai_memory(uuid,jsonb,timestamptz,jsonb) from public,anon;
grant execute on function public.memento_restore_ai_memory(uuid,jsonb,timestamptz,jsonb) to authenticated;
commit;
