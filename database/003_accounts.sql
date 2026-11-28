begin;
-- This schema is private to the application server and the scheduler.
create table memento_jobs.accounts (
  owner uuid primary key references auth.users on delete cascade,
  admin boolean not null default false, active boolean not null default true,
  writable boolean not null default true, ai boolean not null default true,
  gmail boolean not null default true, push boolean not null default true,
  preferences jsonb not null default '{}',
  provider text, model text, api_secret text,
  gmail_address text, gmail_secret text, gmail_connection uuid,
  email_activity boolean not null default true, email_due boolean not null default true
);
create function memento_jobs.create_account() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into memento_jobs.accounts(owner) values(new.id) on conflict do nothing;
  return new;
end; $$;
create trigger memento_account_created after insert on auth.users for each row execute function memento_jobs.create_account();
insert into memento_jobs.accounts(owner) select id from auth.users on conflict do nothing;

-- Apply account restrictions even when the user's Supabase token is used directly.
create function public.memento_access(needs_write boolean) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from memento_jobs.accounts where owner=auth.uid() and active and (not needs_write or writable))
$$;
revoke all on function public.memento_access(boolean) from public;
grant execute on function public.memento_access(boolean) to authenticated;
create policy active_workspace on public.memories as restrictive to authenticated
  using ((select public.memento_access(false)));
create policy allow_insert on public.memories as restrictive for insert to authenticated with check (delivered is null and (select public.memento_access(true)));
create policy allow_update on public.memories as restrictive for update to authenticated using ((select public.memento_access(true)));
create policy allow_delete on public.memories as restrictive for delete to authenticated using ((select public.memento_access(true)));
drop policy own_attachments on storage.objects;
create policy read_memento_files on storage.objects for select to authenticated using
  (bucket_id='memento-private' and (storage.foldername(name))[1]=auth.uid()::text and (select public.memento_access(false)));
create policy upload_memento_files on storage.objects for insert to authenticated with check
  (bucket_id='memento-private' and (storage.foldername(name))[1]=auth.uid()::text and (select public.memento_access(true)));
create policy delete_memento_files on storage.objects for delete to authenticated using
  (bucket_id='memento-private' and (storage.foldername(name))[1]=auth.uid()::text and (select public.memento_access(true)));

create table memento_jobs.devices (
  id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade,
  endpoint text not null unique, p256dh text not null, auth_key text not null
);
create index memento_devices_owner on memento_jobs.devices(owner);
alter table memento_jobs.queue add column owner uuid references auth.users on delete cascade,
  add column device uuid references memento_jobs.devices on delete cascade,
  add column connection uuid, add column event text, add column title text, add column details text, add column due timestamptz;

create function memento_jobs.queue_delivery() returns trigger language plpgsql security definer set search_path='' as $$
declare
  item public.memories%rowtype;
  account memento_jobs.accounts%rowtype;
  action text;
begin
  if TG_OP='DELETE' then item:=old; action:='Deleted';
  elsif TG_OP='INSERT' then item:=new; action:='Created';
  elsif new.delivered is distinct from old.delivered and new.delivered is not null then item:=new; action:='Due';
  elsif (new.title,new.content,new.collection,new.url,new.due,new.done,new.pinned)
      is distinct from (old.title,old.content,old.collection,old.url,old.due,old.done,old.pinned) then
    item:=new;
    action:=case when new.done and not old.done then 'Completed' when old.done and not new.done then 'Reopened' else 'Updated' end;
  else return null; end if;
  select * into account from memento_jobs.accounts where owner=item.owner and active;
  if not found then return null; end if;
  if account.gmail and account.gmail_connection is not null and
      ((action='Due' and account.email_due) or (action<>'Due' and account.email_activity)) then
    insert into memento_jobs.queue(key,task,owner,memory_id,connection,event,title,details,due)
    values(gen_random_uuid()::text,'email',item.owner,item.id,account.gmail_connection,action,item.title,concat_ws(E'\n',item.kind || ' · ' || item.collection, nullif(item.content,''),nullif(item.url,''),item.filename),item.due);
  end if;
  if action='Due' and account.push then
    insert into memento_jobs.queue(key,task,owner,memory_id,device,event,title,due)
    select gen_random_uuid()::text,'push',item.owner,item.id,id,action,item.title,item.due
    from memento_jobs.devices where owner=item.owner;
  end if;
  return null;
end; $$;
create trigger memento_deliver after insert or update or delete on public.memories for each row execute function memento_jobs.queue_delivery();
commit;
