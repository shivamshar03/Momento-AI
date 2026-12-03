begin;
alter table public.habits add column schedule_mask smallint not null default 127 check(schedule_mask between 1 and 127);
grant update(schedule_mask) on public.habits to authenticated;
commit;
