begin;
create table public.reminder_recurrences (
  owner uuid not null references auth.users on delete cascade, memory_id uuid not null,
  frequency text not null check(frequency in ('daily','weekly')),
  scheduled_due timestamptz not null, updated timestamptz not null default now(),
  primary key(owner,memory_id), foreign key(memory_id,owner) references public.memories(id,owner) on delete cascade
);
alter table public.reminder_recurrences enable row level security;
revoke all on public.reminder_recurrences from public,anon,authenticated;
grant select,insert,delete on public.reminder_recurrences to authenticated;
grant update(frequency,scheduled_due,updated) on public.reminder_recurrences to authenticated;
create policy reminder_recurrence_owner on public.reminder_recurrences to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)) and exists(select 1 from public.memories m where m.id=public.reminder_recurrences.memory_id and m.owner=public.reminder_recurrences.owner and m.kind='Reminder' and not m.done));
create policy reminder_recurrence_update on public.reminder_recurrences as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy reminder_recurrence_delete on public.reminder_recurrences as restrictive for delete to authenticated using((select public.memento_access(true)));
create function public.memento_set_reminder_recurrence(p_id uuid,p_frequency text)
returns table(frequency text,scheduled_due timestamptz)
language plpgsql security invoker set search_path='' as $$
declare current_due timestamptz;
begin
  if p_frequency not in ('daily','weekly') then raise exception 'Invalid frequency' using errcode='22023'; end if;
  select m.due into current_due from public.memories m where m.id=p_id and m.owner=(select auth.uid()) and m.kind='Reminder' and not m.done for update;
  if not found then raise exception 'Reminder unavailable' using errcode='P0002'; end if;
  insert into public.reminder_recurrences as r(owner,memory_id,frequency,scheduled_due) values((select auth.uid()),p_id,p_frequency,current_due)
    on conflict(owner,memory_id) do update set frequency=excluded.frequency,scheduled_due=excluded.scheduled_due,updated=now();
  return query select r.frequency,r.scheduled_due from public.reminder_recurrences r where r.owner=(select auth.uid()) and r.memory_id=p_id;
end;
$$;
revoke all on function public.memento_set_reminder_recurrence(uuid,text) from public,anon;
grant execute on function public.memento_set_reminder_recurrence(uuid,text) to authenticated;
create function public.memento_advance_reminder_recurrence() returns trigger language plpgsql security definer set search_path='' as $$
declare recurrence public.reminder_recurrences%rowtype; seconds numeric; steps numeric; next_due timestamptz;
begin
  select * into recurrence from public.reminder_recurrences r where r.owner=old.owner and r.memory_id=old.id for update;
  if not found then return new; end if;
  if new.kind <> 'Reminder' then raise exception 'Disable recurrence before changing the record type' using errcode='23514'; end if;
  if not old.done and new.done then
    if old.due is distinct from new.due then raise exception 'Save the new due time before completing this recurring reminder' using errcode='23514'; end if;
    seconds := case recurrence.frequency when 'daily' then 86400 else 604800 end;
    steps := floor(greatest(0,extract(epoch from (clock_timestamp()-recurrence.scheduled_due)))/seconds)+1;
    next_due := recurrence.scheduled_due + (steps * seconds) * interval '1 second';
    if extract(year from next_due at time zone 'UTC') > 9999 then raise exception 'Next occurrence is outside the supported range' using errcode='22008'; end if;
    update public.reminder_recurrences set scheduled_due=next_due,updated=now() where owner=old.owner and memory_id=old.id;
    new.due := next_due; new.done := false;
  elsif old.due is distinct from new.due and current_setting('memento.snoozing',true) is distinct from '1' then
    update public.reminder_recurrences set scheduled_due=new.due,updated=now() where owner=old.owner and memory_id=old.id;
  end if;
  return new;
end;
$$;
revoke all on function public.memento_advance_reminder_recurrence() from public,anon,authenticated;
create trigger aa_reminder_recurrence before update on public.memories for each row execute function public.memento_advance_reminder_recurrence();
commit;
