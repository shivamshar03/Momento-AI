begin;
create unique index inventory_details_memory_owner on public.inventory_details(memory_id,owner);
create table public.inventory_location_history (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  memory_id uuid not null,
  old_location text not null check(length(old_location) <= 500),
  new_location text not null check(length(new_location) <= 500),
  changed_at timestamptz not null default now(),
  foreign key(memory_id,owner) references public.inventory_details(memory_id,owner) on delete cascade
);
create index inventory_location_history_owner_item on public.inventory_location_history(owner,memory_id,changed_at desc,id desc);
alter table public.inventory_location_history enable row level security;
revoke all on public.inventory_location_history from public,anon,authenticated;
grant select on public.inventory_location_history to authenticated;
create policy inventory_history_owner on public.inventory_location_history to authenticated
  using(owner=(select auth.uid()) and (select public.memento_access(false)));
create function public.memento_inventory_location_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if (tg_op='INSERT' and new.location <> '') or (tg_op='UPDATE' and old.location is distinct from new.location) then
    insert into public.inventory_location_history(owner,memory_id,old_location,new_location)
      values(new.owner,new.memory_id,case when tg_op='INSERT' then '' else old.location end,new.location);
  end if;
  return new;
end; $$;
revoke all on function public.memento_inventory_location_history() from public,anon,authenticated;
create trigger inventory_location_history_after_change after insert or update on public.inventory_details
  for each row execute function public.memento_inventory_location_history();
commit;
