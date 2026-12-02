import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { historyInput } from "../src/lib/history";

test("history validates user-controlled values", () => {
  assert.equal(historyInput.safeParse({ title: "ok", question: "What?", answer: "Here", source_ids: [] }).success, true);
  assert.equal(historyInput.safeParse({ title: "", question: "What?", answer: "Here", source_ids: [] }).success, false);
  assert.equal(historyInput.safeParse({ title: "ok", question: "What?", answer: "Here", source_ids: ["invalid"] }).success, false);
});
test("history RLS isolates owners and enforces read-only access", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema auth; create role anon; create role authenticated;
      grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create table public.access_flags(owner uuid primary key, active boolean, writable boolean);
      create function public.memento_access(needs_write boolean) returns boolean language sql stable security definer as $$select exists(select 1 from public.access_flags where owner=auth.uid() and active and (not needs_write or writable))$$;
      insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into public.access_flags values ('00000000-0000-4000-8000-000000000001',true,true),('00000000-0000-4000-8000-000000000002',true,true);`);
    await db.exec(await readFile("database/005_assistant_history.sql", "utf8"));
    const alice = "00000000-0000-4000-8000-000000000001", bob = "00000000-0000-4000-8000-000000000002";
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]);
    await db.exec("set role authenticated");
    await db.query("insert into public.assistant_history(owner,title,question,answer) values ($1,'A','Q','Answer')", [alice]);
    await assert.rejects(db.query("insert into public.assistant_history(owner,title,question,answer) values ($1,'B','Q','Answer')", [bob]));
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: bob})]);
    assert.equal((await db.query("select * from public.assistant_history")).rows.length, 0);
    assert.equal((await db.query("delete from public.assistant_history returning id")).rows.length, 0);
    await db.exec("reset role");
    await db.query("update public.access_flags set writable=false where owner=$1", [alice]);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]);
    await db.exec("set role authenticated");
    assert.equal((await db.query("select * from public.assistant_history")).rows.length, 1);
    assert.equal((await db.query("delete from public.assistant_history returning id")).rows.length, 0);
    await assert.rejects(db.query("insert into public.assistant_history(owner,title,question,answer) values ($1,'A','Q','Answer')", [alice]));
  } finally { await db.close(); }
});
