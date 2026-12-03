import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";

test("extended people migration preserves old records and owner/write access", async () => {
  const db = new PGlite(), alice = "00000000-0000-4000-8000-000000000001", bob = "00000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create schema auth; create role anon; create role authenticated; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create table public.access_flags(owner uuid primary key, active boolean, writable boolean);
      create function public.memento_access(needs_write boolean) returns boolean language sql stable security definer as $$select exists(select 1 from public.access_flags where owner=auth.uid() and active and (not needs_write or writable))$$;
      insert into auth.users values ('${alice}'), ('${bob}');
      insert into public.access_flags values ('${alice}',true,true), ('${bob}',true,true);`);
    await db.exec(await readFile("database/012_people.sql", "utf8"));
    await db.query("insert into public.people(owner,name,notes) values ($1,'Existing','Preserved')", [alice]);
    await db.exec(await readFile("database/014_people_profile.sql", "utf8"));
    await db.exec(await readFile("database/015_people_ai_consent.sql", "utf8"));
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]); await db.exec("set role authenticated");
    const row = (await db.query<{ name: string; notes: string; occupation: string; anniversary: string | null }>("select name,notes,occupation,anniversary from public.people")).rows[0];
    assert.deepEqual(row, { name: "Existing", notes: "Preserved", occupation: "", anniversary: null });
    assert.equal((await db.query("update public.people set occupation='Engineer' returning id")).rows.length, 1);
    assert.equal((await db.query<{ allow_ai: boolean }>("select allow_ai from public.people")).rows[0].allow_ai, false);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: bob})]);
    assert.equal((await db.query("select * from public.people")).rows.length, 0);
    assert.equal((await db.query("update public.people set occupation='Other' returning id")).rows.length, 0);
    await db.exec("reset role"); await db.query("update public.access_flags set writable=false where owner=$1", [alice]);
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub: alice})]); await db.exec("set role authenticated");
    assert.equal((await db.query("update public.people set occupation='Blocked' returning id")).rows.length, 0);
  } finally { await db.close(); }
});
