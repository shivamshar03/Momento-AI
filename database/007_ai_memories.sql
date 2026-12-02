begin;
create table public.ai_memories (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 150),
  content text not null check(length(trim(content)) between 1 and 4000),
  category text not null check(length(trim(category)) between 1 and 80),
  provenance text not null check(length(trim(provenance)) between 1 and 500),
  confidence text not null check(confidence in ('verified','inferred','uncertain')),
  importance smallint not null check(importance between 1 and 5),
  include_in_ai boolean not null default false,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index ai_memories_owner_updated on public.ai_memories(owner,updated desc);
alter table public.ai_memories enable row level security;
revoke all on public.ai_memories from public,anon,authenticated;
grant select,insert,delete on public.ai_memories to authenticated;
grant update(title,content,category,provenance,confidence,importance,include_in_ai,updated) on public.ai_memories to authenticated;
create policy ai_memory_owner on public.ai_memories to authenticated using(owner=(select auth.uid()) and (select public.memento_access(false))) with check(owner=(select auth.uid()) and (select public.memento_access(true)));
create policy ai_memory_write_update on public.ai_memories as restrictive for update to authenticated using((select public.memento_access(true))) with check((select public.memento_access(true)));
create policy ai_memory_write_delete on public.ai_memories as restrictive for delete to authenticated using((select public.memento_access(true)));
commit;
