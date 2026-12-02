begin;
create table public.assistant_history (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null check (length(trim(title)) between 1 and 150),
  question text not null check (length(trim(question)) between 1 and 600),
  answer text not null check (length(answer) between 1 and 24000),
  source_ids uuid[] not null default '{}',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index assistant_history_owner_updated on public.assistant_history(owner, updated desc);
alter table public.assistant_history enable row level security;
revoke all on public.assistant_history from public, anon, authenticated;
grant select, insert, delete on public.assistant_history to authenticated;
grant update(title, updated) on public.assistant_history to authenticated;
create policy assistant_history_owner on public.assistant_history to authenticated
  using (owner = (select auth.uid()) and (select public.memento_access(false)))
  with check (owner = (select auth.uid()) and (select public.memento_access(true)));
create policy assistant_history_writable on public.assistant_history as restrictive for delete to authenticated
  using ((select public.memento_access(true)));
create policy assistant_history_update_writable on public.assistant_history as restrictive for update to authenticated
  using ((select public.memento_access(true))) with check ((select public.memento_access(true)));
commit;
