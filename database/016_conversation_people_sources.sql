-- IDs only; contact details are resolved through owner-scoped RLS when viewed.
-- Apply after 009 and 015. Earlier turns have no stored people references.
begin;
alter table public.ai_conversation_turns add column if not exists people_source_ids uuid[] not null default '{}';
commit;
