-- Optional performance index for the owner-scoped full-text search.
-- Existing records are indexed without changing or rewriting their data.
create index if not exists memories_search_document on public.memories using gin (
  to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, '') || ' ' || coalesce(collection, '') || ' ' || coalesce(url, '') || ' ' || coalesce(filename, ''))
);
