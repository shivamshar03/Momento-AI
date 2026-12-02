-- Preserve source IDs without retaining AI-memory contents in conversation turns.
-- Run after 006 and 007. Existing turns have no recorded AI-memory references.
begin;
alter table public.ai_conversation_turns add column if not exists ai_source_ids uuid[] not null default '{}';
commit;
