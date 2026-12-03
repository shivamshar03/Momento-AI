begin;
alter table public.goals add column priority text not null default '' check(priority in ('','low','medium','high'));
alter table public.goals add column horizon text not null default '' check(horizon in ('','short','long'));
grant update(priority,horizon) on public.goals to authenticated;
commit;
