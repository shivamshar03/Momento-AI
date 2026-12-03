begin;
create table public.inventory_locations (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  parent_id uuid,
  name text not null check(length(trim(name)) between 1 and 100),
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  unique(id,owner),
  check(parent_id is null or parent_id <> id),
  foreign key(parent_id,owner) references public.inventory_locations(id,owner) on delete no action
);
create index inventory_locations_owner_parent on public.inventory_locations(owner,parent_id,name);
alter table public.inventory_locations enable row level security;
revoke all on public.inventory_locations from public,anon,authenticated;
grant select,insert,delete on public.inventory_locations to authenticated;
-- Parents are intentionally immutable: this prevents reparenting cycles.
grant update(name,updated) on public.inventory_locations to authenticated;
create policy inventory_location_owner on public.inventory_locations to authenticated
  using(owner=(select auth.uid()) and (select public.memento_access(false)))
  with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy inventory_location_write_update on public.inventory_locations as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy inventory_location_write_delete on public.inventory_locations as restrictive for delete to authenticated using((select public.memento_access(true)));
-- Require a previously existing same-owner parent even for multi-row inserts.
create function public.memento_location_parent_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.parent_id is not null and not exists(select 1 from public.inventory_locations p where p.id=new.parent_id and p.owner=new.owner) then
    raise exception 'Parent location not found' using errcode='23503';
  end if;
  return new;
end; $$;
revoke all on function public.memento_location_parent_guard() from public,anon,authenticated;
create trigger inventory_location_parent_before_insert before insert on public.inventory_locations for each row execute function public.memento_location_parent_guard();
commit;
