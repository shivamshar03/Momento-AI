begin;
create function public.memento_due_loans(p_start date,p_end date)
returns table(id uuid,memory_id uuid,title text,direction text,person text,due_date date)
language sql stable security invoker set search_path='' as $$
  select l.id,l.memory_id,m.title,l.direction,l.person,l.due_date from public.inventory_loans l
  join public.memories m on m.id=l.memory_id and m.owner=l.owner
  where l.owner=(select auth.uid()) and m.kind='Item' and p_end=p_start+30
    and not l.returned and l.due_date is not null and l.due_date<p_end
  order by l.due_date,l.id limit 6;
$$;
revoke all on function public.memento_due_loans(date,date) from public,anon;
grant execute on function public.memento_due_loans(date,date) to authenticated;
commit;
