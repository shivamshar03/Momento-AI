-- Existing contacts retain their values. Apply after 012.
begin;
alter table public.people add column occupation text not null default '' check(length(occupation) <= 150);
alter table public.people add column interests text not null default '' check(length(interests) <= 1000);
alter table public.people add column anniversary date;
grant update(occupation,interests,anniversary) on public.people to authenticated;
commit;
