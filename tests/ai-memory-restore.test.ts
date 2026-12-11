import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { aiMemorySnapshot, copyAiMemoryVersion } from "../src/lib/ai-memory";
import { deviceSaveAiMemory, deviceAiMemoryVersions } from "../src/lib/client/device-ai-memories";
const base = { title:"Preference",content:"Tea",category:"Personal",provenance:"User",confidence:"verified" as const,importance:3,include_in_ai:true };
test("device restoration rejects changed content even when timestamps match and preserves history", async () => {
 const first=await deviceSaveAiMemory(base), second=await deviceSaveAiMemory({ ...base,content:"Coffee" },first.id), stale={ ...first,updated:second.updated };
 await assert.rejects(deviceSaveAiMemory({ ...base,include_in_ai:false },first.id,stale));
 const before=await deviceAiMemoryVersions(first.id), draft=copyAiMemoryVersion(before[0]), restored=await deviceSaveAiMemory(draft,first.id,second);
 assert.equal(restored.content,"Tea"); assert.equal(restored.include_in_ai,false); assert.equal((await deviceAiMemoryVersions(first.id))[0].content,"Coffee");
});
test("managed restoration is owner-scoped, rejects stale snapshots and denies read-only writes", async () => {
 const db=new PGlite(), alice="00000000-0000-4000-8000-000000000001", bob="00000000-0000-4000-8000-000000000002";
 try {
  await db.exec(`create schema auth; create role anon; create role authenticated; grant usage on schema auth to authenticated;
   create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
   create table public.access_flags(owner uuid primary key,active boolean,writable boolean); create function public.memento_access(needs_write boolean) returns boolean language sql stable security definer as $$select exists(select 1 from public.access_flags where owner=auth.uid() and active and (not needs_write or writable))$$;`);
  await db.query("insert into auth.users values ($1),($2)",[alice,bob]); await db.query("insert into public.access_flags values ($1,true,true),($2,true,true)",[alice,bob]);
  for (const file of ["007_ai_memories","010_ai_memory_versions","052_ai_memory_restore"]) await db.exec(await readFile(`database/${file}.sql`,"utf8"));
  await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:alice})]); await db.exec("set role authenticated");
  const row=(await db.query<{id:string;updated:Date}>("insert into public.ai_memories(owner,title,content,category,provenance,confidence,importance,include_in_ai) values ($1,'Preference','Tea','Personal','User','verified',3,true) returning id,updated",[alice])).rows[0];
  const expected=aiMemorySnapshot(base), restored={ ...base,content:"Older",include_in_ai:false }, call="select * from public.memento_restore_ai_memory($1,$2::jsonb,$3::timestamptz,$4::jsonb)";
  assert.equal((await db.query(call,[row.id,JSON.stringify({ ...expected,content:"Changed" }),row.updated,JSON.stringify(restored)])).rows.length,0);
  await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:bob})]); assert.equal((await db.query(call,[row.id,JSON.stringify(expected),row.updated,JSON.stringify(restored)])).rows.length,0);
  await db.exec("reset role"); await db.query("update public.access_flags set writable=false where owner=$1",[alice]); await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:alice})]); await db.exec("set role authenticated"); assert.equal((await db.query(call,[row.id,JSON.stringify(expected),row.updated,JSON.stringify(restored)])).rows.length,0);
  await db.exec("reset role"); await db.query("update public.access_flags set writable=true where owner=$1",[alice]); await db.exec("set role authenticated"); const result=(await db.query<{content:string;include_in_ai:boolean}>(call,[row.id,JSON.stringify(expected),row.updated,JSON.stringify(restored)])).rows; assert.equal(result[0].content,"Older"); assert.equal(result[0].include_in_ai,false); assert.equal((await db.query("select * from public.ai_memory_versions")).rows.length,1);
 } finally { await db.close(); }
});
