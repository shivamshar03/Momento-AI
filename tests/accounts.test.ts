import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
test("account policies and notification queue enforce workspace permissions", async () => {
  const db = new PGlite({ extensions: { vector } });
  await db.exec(`
create schema extensions; create schema auth; create schema storage;
create role anon; create role authenticated;
grant usage on schema auth,storage,extensions to authenticated;
create table auth.users(id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int);
create table storage.objects(name text,bucket_id text); alter table storage.objects enable row level security;
grant select,insert,delete on storage.objects to authenticated;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
`);
  for (const file of ["001_workspace", "003_accounts"])
    await db.exec(await readFile("database/" + file + ".sql", "utf8"));
  const u = "67cf449a-4706-41d1-9062-ae13569ef6d8",
    v = "9c6a1f13-2ceb-4b96-bdbe-30d9f3ac1070";
  await db.query("insert into auth.users(id,email) values($1,$2),($3,$4)", [
    u,
    "member@example.test",
    v,
    "admin@example.test",
  ]);
  await db.query("update memento_jobs.accounts set admin=true where owner=$1", [
    v,
  ]);
  await db.query(
    "update memento_jobs.accounts set gmail_connection=gen_random_uuid() where owner=$1",
    [u],
  );
  await db.query(
    "insert into memento_jobs.devices(owner,endpoint,p256dh,auth_key) values($1,'https://fcm.googleapis.com/test','demo','demo')",
    [u],
  );
  const insert = `insert into public.memories(owner,title,kind,collection,due) values($1,'File report','Reminder','Work',now()) returning id`;
  async function as(id: string) {
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub: id }),
    ]);
    await db.exec("set role authenticated");
  }
  await as(u);
  const {
    rows: [m],
  } = await db.query<{ id: string }>(insert, [u]);
  await assert.rejects(db.query(insert, [v]), /row-level security/);
  await assert.rejects(
    db.exec("select * from memento_jobs.accounts"),
    /permission denied/,
  );
  await db.exec("reset role");
  await as(v);
  assert.equal(
    (await db.exec("select * from public.memories"))[0].rows.length,
    0,
  );
  await db.exec("reset role");
  await db.query("update public.memories set delivered=now() where id=$1", [
    m.id,
  ]);
  assert.deepEqual(
    (
      await db.query(
        "select task,event from memento_jobs.queue where task<>'index' order by task,event",
      )
    ).rows,
    [
      { task: "email", event: "Created" },
      { task: "email", event: "Due" },
      { task: "push", event: "Due" },
    ],
  );
  await db.query(
    "update memento_jobs.accounts set writable=false where owner=$1",
    [u],
  );
  await as(u);
  assert.equal(
    (await db.query("select * from public.memories")).rows.length,
    1,
  );
  assert.equal(
    (await db.query("update public.memories set title='X' returning id")).rows
      .length,
    0,
  );
  await assert.rejects(db.query(insert, [u]), /row-level security/);
  await assert.rejects(
    db.query("insert into storage.objects values($1,'memento-private')", [
      u + "/file",
    ]),
    /row-level security/,
  );
  await db.exec("reset role");
  await db.query(
    "update memento_jobs.accounts set active=false where owner=$1",
    [u],
  );
  await as(u);
  assert.equal(
    (await db.query("select * from public.memories")).rows.length,
    0,
  );
  await db.exec("reset role");

  await db.close();
});
