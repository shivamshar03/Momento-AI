begin;
create extension if not exists vector with schema extensions;
set local search_path = public, extensions;
create table public.memories (
  id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 150), content text not null default '' check(length(content)<=24000),
  kind text not null check(kind in ('Note','Link','File','Item','Reminder')),
  collection text not null check(collection in ('Work','Personal','Ideas','Learning')),
  url text not null default '', due timestamptz, done boolean not null default false, pinned boolean not null default false,
  filename text, object_key text unique, embedding vector(1536), delivered timestamptz,
  created timestamptz not null default now(), updated timestamptz not null default now(),
  check(kind <> 'Reminder' or due is not null),
  check((kind = 'File') = (object_key is not null and filename is not null)),
  check(object_key is null or split_part(object_key,'/',1)=owner::text)
);
create index memory_owner_updated on public.memories(owner,updated desc);
create index memory_embedding on public.memories using hnsw (embedding vector_cosine_ops);
create index reminder_due on public.memories(due) where kind='Reminder' and not done and delivered is null;
alter table public.memories enable row level security;
create policy own_memories on public.memories to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
revoke all on public.memories from anon, authenticated;
grant select, delete on public.memories to authenticated;
grant insert on public.memories to authenticated;
grant update(title,content,collection,url,due,done,pinned,kind,updated) on public.memories to authenticated;
insert into storage.buckets(id,name,public,file_size_limit) values('memento-private','memento-private',false,4194304);
create policy own_attachments on storage.objects for all to authenticated
using(bucket_id='memento-private' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check(bucket_id='memento-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

create schema if not exists memento_jobs;
revoke all on schema memento_jobs from public,anon,authenticated;
create table memento_jobs.queue(
  key text primary key, task text not null, memory_id uuid, object_key text,
  available timestamptz not null default now(), lease uuid, attempts int not null default 0
);
create function memento_jobs.on_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if TG_OP='DELETE' then
    delete from memento_jobs.queue where key='index:'||old.id;
    if old.object_key is not null then
      insert into memento_jobs.queue(key,task,object_key) values('delete:'||old.object_key,'delete',old.object_key) on conflict do nothing;
    end if;
    return old;
  end if;
  if TG_OP='INSERT' or (old.title,old.content,old.collection,old.url) is distinct from (new.title,new.content,new.collection,new.url) then
    new.embedding=null;
    insert into memento_jobs.queue(key,task,memory_id) values('index:'||new.id,'index',new.id)
      on conflict(key) do update set available=now(),lease=null,attempts=0;
  end if;
  if TG_OP='UPDATE' and (old.due,old.done) is distinct from (new.due,new.done) then new.delivered=null; end if;
  return new;
end; $$;
create trigger memory_changed before insert or update or delete on public.memories for each row execute function memento_jobs.on_change();
commit;
