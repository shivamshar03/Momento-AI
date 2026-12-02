import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { aiMemoryInput, aiMemoryRequest, prepareMemorySuggestion, rankSemanticAiMemories, sensitiveMemoryWarnings, findMemoryConflicts, selectRelevantAiMemories } from "../src/lib/ai-memory";
import { preferencesSchema } from "../src/lib/account";

test("AI memory consent defaults off and input requires provenance and explicit approval state", () => {
  assert.equal(preferencesSchema.parse({}).aiMemoryEnabled, false);
  assert.equal(preferencesSchema.parse({}).aiMemorySemanticEnabled, false);
  const value = { title: "Color", content: "Blue", category: "Preference", provenance: "Entered by me", confidence: "verified", importance: 3, include_in_ai: false };
  assert.equal(aiMemoryInput.safeParse(value).success, true);
  assert.equal(aiMemoryInput.safeParse({ ...value, provenance: "" }).success, false);
  assert.equal(aiMemoryInput.safeParse({ ...value, include_in_ai: undefined }).success, false);
  assert.equal(aiMemoryInput.safeParse({ ...value, importance: 6 }).success, false);
  assert.deepEqual(selectRelevantAiMemories([value], "What color?"), [value]);
  assert.deepEqual(selectRelevantAiMemories([value], "Where is the passport?"), []);
});
test("AI memory RLS isolates users and denies read-only writes", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema auth; create role anon; create role authenticated; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create table public.access_flags(owner uuid primary key, active boolean, writable boolean);
      create function public.memento_access(needs_write boolean) returns boolean language sql stable security definer as $$select exists(select 1 from public.access_flags where owner=auth.uid() and active and (not needs_write or writable))$$;
      insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into public.access_flags values ('00000000-0000-4000-8000-000000000001',true,true),('00000000-0000-4000-8000-000000000002',true,true);`);
    await db.exec(await readFile("database/007_ai_memories.sql", "utf8"));
    await db.exec(await readFile("database/010_ai_memory_versions.sql", "utf8"));
    const alice = "00000000-0000-4000-8000-000000000001", bob = "00000000-0000-4000-8000-000000000002";
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]); await db.exec("set role authenticated");
    const insert = "insert into public.ai_memories(owner,title,content,category,provenance,confidence,importance) values ($1,'Color','Blue','Preference','Me','verified',3)";
    await db.query(insert, [alice]); await assert.rejects(db.query(insert, [bob]));
    await db.query("update public.ai_memories set content='Green'");
    await db.query("update public.ai_memories set content='Green'");
    const versions = (await db.query<{content: string; include_in_ai: boolean}>("select content,include_in_ai from public.ai_memory_versions")).rows;
    assert.deepEqual(versions, [{ content: "Blue", include_in_ai: false }]);
    await assert.rejects(db.query("insert into public.ai_memory_versions(memory_id,owner,title,content,category,provenance,confidence,importance,include_in_ai) select id,owner,title,content,category,provenance,confidence,importance,include_in_ai from public.ai_memories"));
    assert.equal((await db.query<{include_in_ai: boolean}>("select include_in_ai from public.ai_memories")).rows[0].include_in_ai, false);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: bob})]);
    assert.equal((await db.query("select * from public.ai_memories")).rows.length, 0);
    assert.equal((await db.query("select * from public.ai_memory_versions")).rows.length, 0);
    assert.equal((await db.query("delete from public.ai_memories returning id")).rows.length, 0);
    await db.exec("reset role"); await db.query("update public.access_flags set writable=false where owner=$1", [alice]);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]); await db.exec("set role authenticated");
    assert.equal((await db.query("select * from public.ai_memories")).rows.length, 1);
    assert.equal((await db.query("select * from public.ai_memory_versions")).rows.length, 1);
    assert.equal((await db.query("update public.ai_memories set include_in_ai=true returning id")).rows.length, 0);
    await assert.rejects(db.query(insert, [alice]));
    await db.exec("reset role");
    await db.query("delete from public.ai_memories where owner=$1", [alice]);
    assert.equal((await db.query("select * from public.ai_memory_versions")).rows.length, 0);
  } finally { await db.close(); }
});


test("sensitive pattern warnings require explicit review before AI approval", () => {
  const memory = { title: "Login", content: "Password: example", category: "Account", provenance: "Entered by me", confidence: "verified", importance: 3, include_in_ai: true };
  assert.ok(sensitiveMemoryWarnings(memory).includes("credential"));
  assert.equal(aiMemoryRequest.safeParse(memory).success, false);
  assert.equal(aiMemoryRequest.safeParse({ ...memory, sensitive_acknowledged: true }).success, true);
  assert.equal(aiMemoryRequest.safeParse({ ...memory, include_in_ai: false }).success, true);
  assert.deepEqual(sensitiveMemoryWarnings({ ...memory, content: "Favorite color is blue" }), []);
});


test("AI memory warnings identify exact content duplicates and same-title differences", () => {
  const existing = [ { id: "a", title: "Favorite Color", content: "Blue" }, { id: "b", title: "Other", content: "blue" }, { id: "c", title: "favorite color", content: "Green" } ];
  const found = findMemoryConflicts({ title: " Favorite color ", content: "BLUE" }, existing);
  assert.deepEqual(found.duplicates.map((item) => item.id), ["a", "b"]);
  assert.deepEqual(found.possibleConflicts.map((item) => item.id), ["c"]);
  assert.deepEqual(findMemoryConflicts({ title: "Favorite color", content: "Blue" }, existing, "a").duplicates.map((item) => item.id), ["b"]);
  assert.equal(findMemoryConflicts({ title: "", content: "Blue" }, existing).duplicates.length, 0);
});


test("model suggestions are unverified drafts and cannot grant consent", () => {
  const draft = prepareMemorySuggestion({ title: "Preference", content: "Likes tea", category: "Personal", importance: 3, include_in_ai: true, confidence: "verified" });
  assert.equal(draft.include_in_ai, false);
  assert.equal(draft.confidence, "inferred");
  assert.equal(draft.provenance, "AI suggestion from text supplied by me");
  assert.throws(() => prepareMemorySuggestion({ title: "", content: "", category: "", importance: 100 }));
});


test("semantic AI memory ranking ignores invalid vectors and returns closest matches", () => {
  const items = [{ item: "close", vector: [1, 0] }, { item: "far", vector: [-1, 0] }, { item: "zero", vector: [0, 0] }, { item: "wrong size", vector: [1] }, { item: "second", vector: [0.8, 0.6] }];
  assert.deepEqual(rankSemanticAiMemories([1, 0], items), ["close", "second"]);
  assert.deepEqual(rankSemanticAiMemories([0, 0], items), []);
});
