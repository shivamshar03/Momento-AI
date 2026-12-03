-- Contact details are never included in assistant requests by default.
begin;
alter table public.people add column allow_ai boolean not null default false;
grant update(allow_ai) on public.people to authenticated;
commit;
