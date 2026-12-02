begin;
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 150),
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  unique (id, owner)
);
create table public.ai_conversation_turns (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  owner uuid not null references auth.users on delete cascade,
  question text not null check(length(trim(question)) between 1 and 600),
  answer text not null check(length(trim(answer)) between 1 and 24000),
  source_ids uuid[] not null default '{}',
  created timestamptz not null default now(),
  foreign key (conversation_id, owner) references public.ai_conversations(id, owner) on delete cascade
);
create index ai_conversations_owner_updated on public.ai_conversations(owner,updated desc);
create index ai_turns_conversation_created on public.ai_conversation_turns(conversation_id,created desc,id desc);
alter table public.ai_conversations enable row level security;
alter table public.ai_conversation_turns enable row level security;
revoke all on public.ai_conversations, public.ai_conversation_turns from public, anon, authenticated;
grant select, insert, delete on public.ai_conversations to authenticated;
grant update(title,updated) on public.ai_conversations to authenticated;
grant select, insert on public.ai_conversation_turns to authenticated;
create policy conversation_owner on public.ai_conversations to authenticated using (owner=(select auth.uid()) and (select public.memento_access(false))) with check (owner=(select auth.uid()) and (select public.memento_access(true)));
create policy conversation_write_update on public.ai_conversations as restrictive for update to authenticated using ((select public.memento_access(true))) with check ((select public.memento_access(true)));
create policy conversation_write_delete on public.ai_conversations as restrictive for delete to authenticated using ((select public.memento_access(true)));
create policy turn_owner on public.ai_conversation_turns to authenticated using (owner=(select auth.uid()) and (select public.memento_access(false))) with check (owner=(select auth.uid()) and (select public.memento_access(true)));
commit;
