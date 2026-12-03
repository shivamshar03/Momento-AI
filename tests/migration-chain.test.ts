import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

test("non-destructive migration chain preserves records and isolates two users", async () => {
  const db = new PGlite({ extensions: { vector } });
  const alice = "00000000-0000-4000-8000-000000000001", bob = "00000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create schema extensions; create schema auth; create schema storage;
      create role anon; create role authenticated; grant usage on schema auth,storage,extensions to authenticated;
      create table auth.users(id uuid primary key,email text,created_at timestamptz default now());
      create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int);
      create table storage.objects(name text,bucket_id text); alter table storage.objects enable row level security;
      grant select,insert,delete on storage.objects to authenticated;
      create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;`);
    await db.exec(await readFile("database/001_workspace.sql", "utf8"));
    await db.query("insert into auth.users(id,email) values ($1,'alice@example.test'),($2,'bob@example.test')", [alice,bob]);
    await db.query("insert into public.memories(owner,title,kind,collection,content) values ($1,'Existing record','Note','Personal','Kept safe')", [alice]);
    for (const file of ["003_accounts", "004_search", "005_assistant_history", "006_conversations", "007_ai_memories", "008_conversation_search", "009_conversation_ai_sources", "010_ai_memory_versions", "011_ai_memory_search", "012_people", "013_people_interactions", "014_people_profile", "015_people_ai_consent", "016_conversation_people_sources", "017_inventory_details"])
      await db.exec(await readFile(`database/${file}.sql`, "utf8"));
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: alice })]);
    await db.exec("set role authenticated");
    assert.equal((await db.query<{title: string}>("select title from public.memories")).rows[0].title, "Existing record");
    await assert.rejects(db.query("insert into public.memories(owner,title,kind,collection) values($1,'Forbidden','Note','Personal')", [bob]));
    const original = (await db.query<{ updated: string }>(`select to_char(updated at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as updated from public.memories where title='Existing record'`)).rows[0].updated;
    const write = `update public.memories set content='Edited',updated=now()+interval '1 second' where owner=$1 and title='Existing record' and date_trunc('milliseconds',updated)=date_trunc('milliseconds',$2::timestamptz) returning id`;
    assert.equal((await db.query(write, [alice, original])).rows.length, 1);
    assert.equal((await db.query(write, [alice, original])).rows.length, 0);
    // A failing row in a multi-record INSERT cannot leave an earlier row behind.
    await assert.rejects(db.query("insert into public.memories(owner,title,kind,collection,due) values ($1,'Valid','Note','Personal',null),($1,'Invalid','Reminder','Personal',null)", [alice]));
    assert.equal((await db.query("select id from public.memories where title='Valid'")).rows.length, 0);
    const item = (await db.query<{ id: string }>("insert into public.memories(owner,title,kind,collection) values ($1,'Watch','Item','Personal') returning id", [alice])).rows[0];
    const note = (await db.query<{ id: string }>("select id from public.memories where title='Existing record'")).rows[0];
    await db.query("insert into public.inventory_details(owner,memory_id,location) values ($1,$2,'Desk')", [alice,item.id]);
    await assert.rejects(db.query("insert into public.inventory_details(owner,memory_id) values ($1,$2)", [alice,note.id]));
    await assert.rejects(db.query("insert into public.inventory_details(owner,memory_id) values ($1,$2)", [bob,item.id]));
    await assert.rejects(db.query("update public.memories set kind='Note' where id=$1", [item.id]));
    const person = (await db.query<{ id: string }>("insert into public.people(owner,name,relationship) values ($1,'Asha','Friend') returning id", [alice])).rows[0];
    await db.query("insert into public.people_interactions(owner,person_id,occurred_at,kind) values ($1,$2,now(),'Meeting')", [alice,person.id]);
    await assert.rejects(db.query("insert into public.people_interactions(owner,person_id,occurred_at,kind) values ($1,$2,now(),'Forbidden')", [bob,person.id]));
    await assert.rejects(db.query("insert into public.people(owner,name) values ($1,'Forbidden')", [bob]));
    assert.equal((await db.query<{allow_ai: boolean}>("select allow_ai from public.people where id=$1", [person.id])).rows[0].allow_ai, false);
    assert.equal((await db.query("update public.people set allow_ai=true where id=$1 returning id", [person.id])).rows.length, 1);
    await db.query("insert into public.assistant_history(owner,title,question,answer) values ($1,'Saved','Question','Answer')", [alice]);
    const conversation = (await db.query<{ id: string }>("insert into public.ai_conversations(owner,title) values ($1,'Private conversation') returning id", [alice])).rows[0];
    await db.query("insert into public.ai_conversation_turns(owner,conversation_id,question,answer) values ($1,$2,'Private question','Private answer')", [alice, conversation.id]);
    await db.query("insert into public.ai_memories(owner,title,content,category,provenance,confidence,importance) values ($1,'Color','Blue','Preferences','Me','verified',3)", [alice]);
    await db.query("update public.ai_memories set content='Green'");
    assert.equal((await db.query("select * from public.ai_memory_versions")).rows.length, 1);
    await db.query("insert into public.ai_memories(owner,title,content,category,provenance,confidence,importance) select $1,'Memory ' || n,'Pattern 50%','Personal','Me','uncertain',3 from generate_series(1,24) n", [alice]);
    assert.equal((await db.query("select * from public.memento_search_ai_memories('50%',0,20)")).rows.length, 20);
    assert.equal((await db.query("select * from public.memento_search_ai_memories('50%',20,20)")).rows.length, 4);
    assert.equal((await db.query("select * from public.memento_search_ai_memories('50_',0,20)")).rows.length, 0);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: bob })]);
    for (const table of ["memories", "assistant_history", "ai_conversations", "ai_conversation_turns", "ai_memories", "ai_memory_versions", "people", "people_interactions", "inventory_details"])
      assert.equal((await db.query(`select * from public.${table}`)).rows.length, 0, table);
    assert.equal((await db.query("select * from public.memento_search_conversations('',0,20)")).rows.length, 0);
    assert.equal((await db.query("select * from public.memento_search_ai_memories('',0,20)")).rows.length, 0);
    await db.exec("reset role");
    await db.query("update memento_jobs.accounts set writable=false where owner=$1", [alice]);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: alice })]);
    await db.exec("set role authenticated");
    assert.equal((await db.query("select * from public.people")).rows.length, 1);
    assert.equal((await db.query("select * from public.people_interactions")).rows.length, 1);
    assert.equal((await db.query("delete from public.people_interactions returning id")).rows.length, 0);
    await assert.rejects(db.query("insert into public.people(owner,name) values ($1,'Blocked')", [alice]));
    assert.equal((await db.query("update public.people set allow_ai=false returning id")).rows.length, 0);
    assert.equal((await db.query("delete from public.people returning id")).rows.length, 0);
    await db.exec("reset role");
    await db.query("delete from public.memories where id=$1", [item.id]);
    assert.equal((await db.query("select * from public.inventory_details")).rows.length, 0);
    await db.query("delete from public.people where id=$1", [person.id]);
    assert.equal((await db.query("select * from public.people_interactions")).rows.length, 0);
  } finally { await db.close(); }
});
