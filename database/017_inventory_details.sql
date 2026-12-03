begin;
create unique index memories_id_owner on public.memories(id,owner);
create table public.inventory_details (
  memory_id uuid primary key,
  owner uuid not null references auth.users on delete cascade,
  location text not null default '' check(length(location) <= 500),
  purchase_date date,
  price_paise bigint check(price_paise between 0 and 999999999999),
  serial_number text not null default '' check(length(serial_number) <= 200),
  warranty_until date,
  updated timestamptz not null default now(),
  foreign key(memory_id,owner) references public.memories(id,owner) on delete cascade
);
create index inventory_owner on public.inventory_details(owner,memory_id);
alter table public.inventory_details enable row level security;
revoke all on public.inventory_details from public,anon,authenticated;
grant select,insert,delete on public.inventory_details to authenticated;
grant update(location,purchase_date,price_paise,serial_number,warranty_until,updated) on public.inventory_details to authenticated;
create policy inventory_owner on public.inventory_details to authenticated
  using(owner=(select auth.uid()) and (select public.memento_access(false)))
  with check(owner=(select auth.uid()) and (select public.memento_access(true)) and exists(select 1 from public.memories m where m.id=public.inventory_details.memory_id and m.owner=public.inventory_details.owner and m.kind='Item'));
create policy inventory_write_update on public.inventory_details as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy inventory_write_delete on public.inventory_details as restrictive for delete to authenticated using((select public.memento_access(true)));
create function public.memento_guard_inventory_kind() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.kind='Item' and new.kind<>'Item' and exists(select 1 from public.inventory_details d where d.memory_id=old.id and d.owner=old.owner) then
    raise exception 'Remove inventory details before changing the record type' using errcode='23514';
  end if;
  return new;
end; $$;
revoke all on function public.memento_guard_inventory_kind() from public,anon,authenticated;
create trigger inventory_kind_guard before update of kind on public.memories for each row execute function public.memento_guard_inventory_kind();
commit;
