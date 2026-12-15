import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { boundedContext, conversationTitle, conversationQuestion, conversationSearchPattern, conversationSearch, resolveAiSourceTitles, resolvePeopleSourceNames, conversationMemoryText, selectedConversation } from "../src/lib/conversations";

test("conversation context retains only eight bounded complete turns", () => {
  const turns = Array.from({length: 10}, (_, i) => ({ question: `${i}`.repeat(700), answer: "a".repeat(3000) }));
  const result = boundedContext(turns);
  assert.equal(result.length, 8);
  assert.equal(result[0].question[0], "2");
  assert.equal(result[0].question.length, 600);
  assert.equal(result[0].answer.length, 2000);
  assert.equal(conversationTitle.safeParse(" ").success, false);
  assert.equal(conversationQuestion.safeParse("x".repeat(601)).success, false);
});
test("conversation tables enforce owner, write access and cascading deletion", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema auth; create role anon; create role authenticated; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create table public.access_flags(owner uuid primary key, active boolean, writable boolean);
      create function public.memento_access(needs_write boolean) returns boolean language sql stable security definer as $$select exists(select 1 from public.access_flags where owner=auth.uid() and active and (not needs_write or writable))$$;
      insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into public.access_flags values ('00000000-0000-4000-8000-000000000001',true,true),('00000000-0000-4000-8000-000000000002',true,true);`);
    await db.exec(await readFile("database/006_conversations.sql", "utf8"));
    await db.exec(await readFile("database/008_conversation_search.sql", "utf8"));
    const alice = "00000000-0000-4000-8000-000000000001", bob = "00000000-0000-4000-8000-000000000002";
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]);
    await db.exec("set role authenticated");
    const conversation = (await db.query<{id: string}>("insert into public.ai_conversations(owner,title) values ($1,'Private') returning id", [alice])).rows[0];
    await db.query("insert into public.ai_conversation_turns(owner,conversation_id,question,answer) values ($1,$2,'Question with literal 50%','A')", [alice, conversation.id]);
    await db.query("insert into public.ai_conversations(owner,title) select $1, 'Entry ' || n from generate_series(1,24) as n", [alice]);
    assert.equal((await db.query("select * from public.memento_search_conversations('',0,20)")).rows.length, 20);
    assert.equal((await db.query("select * from public.memento_search_conversations('',20,20)")).rows.length, 5);
    assert.equal((await db.query("select * from public.memento_search_conversations('50%',0,20)")).rows.length, 1);
    assert.equal((await db.query("select * from public.memento_search_conversations('50_',0,20)")).rows.length, 0);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: bob})]);
    assert.equal((await db.query("select * from public.ai_conversations")).rows.length, 0);
    assert.equal((await db.query("select * from public.memento_search_conversations('',0,20)")).rows.length, 0);
    assert.equal((await db.query("select * from public.ai_conversation_turns")).rows.length, 0);
    await assert.rejects(db.query("insert into public.ai_conversation_turns(owner,conversation_id,question,answer) values ($1,$2,'Q','A')", [bob, conversation.id]));
    await db.exec("reset role");
    await db.query("update public.access_flags set writable=false where owner=$1", [alice]);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]); await db.exec("set role authenticated");
    assert.equal((await db.query("select * from public.ai_conversation_turns")).rows.length, 1);
    assert.equal((await db.query("delete from public.ai_conversations returning id")).rows.length, 0);
    await assert.rejects(db.query("insert into public.ai_conversation_turns(owner,conversation_id,question,answer) values ($1,$2,'Q','A')", [alice, conversation.id]));
    await db.exec("reset role");
    await db.query("delete from public.ai_conversations where id=$1", [conversation.id]);
    assert.equal((await db.query("select * from public.ai_conversation_turns")).rows.length, 0);
  } finally { await db.close(); }
});


test("conversation search treats wildcard characters as literal text", () => {
  assert.equal(conversationSearchPattern("50%_done"), "%50\\%\\_done%");
  assert.equal(conversationSearch.safeParse("x".repeat(121)).success, false);
});


test("AI source migration preserves existing turns and resolves only visible titles", async () => {
  const db = new PGlite();
  try {
    await db.exec("create table public.ai_conversation_turns (question text); insert into public.ai_conversation_turns values ('Existing');");
    const migration = await readFile("database/009_conversation_ai_sources.sql", "utf8");
    await db.exec(migration);
    await db.exec(migration);
    const rows = (await db.query<{ question: string; ai_source_ids: string[] }>("select question, ai_source_ids from public.ai_conversation_turns")).rows;
    assert.deepEqual(rows, [{ question: "Existing", ai_source_ids: [] }]);
    assert.deepEqual(resolveAiSourceTitles(["private", "visible"], [{ id: "visible", title: "Allowed" }]), [{ id: "visible", title: "Allowed" }]);
  } finally { await db.close(); }
});


test("conversation-to-memory input is bounded and marks the answer unverified", () => {
  const text = conversationMemoryText({ question: "Question?", answer: "x".repeat(24000) });
  assert.equal(text.length, 12000);
  assert.match(text, /User question:\nQuestion\?/);
  assert.match(text, /Assistant response \(unverified\)/);
});


test("people source migration preserves older turns and resolves only visible people", async () => {
  const db = new PGlite();
  try {
    await db.exec("create table public.ai_conversation_turns (question text); insert into public.ai_conversation_turns values ('Existing');");
    const migration = await readFile("database/016_conversation_people_sources.sql", "utf8");
    await db.exec(migration); await db.exec(migration);
    assert.deepEqual((await db.query("select question,people_source_ids from public.ai_conversation_turns")).rows, [{ question: "Existing", people_source_ids: [] }]);
    assert.deepEqual(resolvePeopleSourceNames(["private", "visible"], [{ id: "visible", name: "Asha" }]), [{ id: "visible", name: "Asha" }]);
  } finally { await db.close(); }
});


test("open conversation survives history filtering without showing another selection", () => {
  const active = { id: "first", title: "Original", created: "2026-01-01", updated: "2026-01-01" };
  const updated = { ...active, title: "Renamed" };
  const other = { ...active, id: "second" };
  assert.equal(selectedConversation([other], active.id, active), active);
  assert.equal(selectedConversation([updated], active.id, active), updated);
  assert.equal(selectedConversation([other], "missing", active), null);
  assert.equal(selectedConversation([active], null, active), null);
});
