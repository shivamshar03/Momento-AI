-- Preserve the previous value when an AI memory is edited. Deleting a memory
-- deletes its history too; history is never eligible for provider retrieval.
begin;
create table public.ai_memory_versions (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.ai_memories(id) on delete cascade,
  owner uuid not null references auth.users on delete cascade,
  title text not null, content text not null, category text not null,
  provenance text not null, confidence text not null, importance smallint not null,
  include_in_ai boolean not null,
  changed_at timestamptz not null default now()
);
create index ai_memory_versions_owner_memory_time on public.ai_memory_versions(owner,memory_id,changed_at desc,id desc);
alter table public.ai_memory_versions enable row level security;
revoke all on public.ai_memory_versions from public, anon, authenticated;
grant select on public.ai_memory_versions to authenticated;
create policy ai_memory_version_read on public.ai_memory_versions to authenticated
  using (owner=(select auth.uid()) and (select public.memento_access(false)));
create function public.memento_version_ai_memory() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (old.title,old.content,old.category,old.provenance,old.confidence,old.importance,old.include_in_ai)
      is distinct from (new.title,new.content,new.category,new.provenance,new.confidence,new.importance,new.include_in_ai) then
    insert into public.ai_memory_versions(memory_id,owner,title,content,category,provenance,confidence,importance,include_in_ai)
    values(old.id,old.owner,old.title,old.content,old.category,old.provenance,old.confidence,old.importance,old.include_in_ai);
  end if;
  return new;
end; $$;
revoke all on function public.memento_version_ai_memory() from public, anon, authenticated;
create trigger ai_memory_version_before_update before update on public.ai_memories
  for each row execute function public.memento_version_ai_memory();
commit;
