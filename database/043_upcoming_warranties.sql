begin;
create function public.memento_upcoming_warranties(p_start date,p_end date)
returns table(memory_id uuid,title text,warranty_until date)
language sql stable security invoker set search_path='' as $$
  select d.memory_id,m.title,d.warranty_until from public.inventory_details d
  join public.memories m on m.id=d.memory_id and m.owner=d.owner
  where d.owner=(select auth.uid()) and m.kind='Item' and p_end=p_start+30
    and d.warranty_until>=p_start and d.warranty_until<p_end
  order by d.warranty_until,d.memory_id limit 6;
$$;
revoke all on function public.memento_upcoming_warranties(date,date) from public,anon;
grant execute on function public.memento_upcoming_warranties(date,date) to authenticated;
commit;
