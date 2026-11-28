import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";

test("scheduled SQL delivers due reminders and sends the authorized worker request", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema memento_jobs;
      create schema vault;
      create schema net;
      create table public.memories (
        kind text, done boolean, due timestamptz, delivered timestamptz
      );
      create table memento_jobs.queue (available timestamptz);
      create table vault.decrypted_secrets (name text, decrypted_secret text);
      create table net.requests (
        url text, headers jsonb, body jsonb, timeout_milliseconds int
      );
      create function net.http_post(
        url text, headers jsonb, body jsonb, timeout_milliseconds int
      ) returns bigint language plpgsql as $$
      begin
        insert into net.requests values ($1, $2, $3, $4);
        return 1;
      end;
      $$;
      insert into vault.decrypted_secrets values
        ('memento_origin', 'https://app.example.test'),
        ('memento_job_secret', 'fixture-secret');
      insert into public.memories values
        ('Reminder', false, now() - interval '1 minute', null),
        ('Reminder', true, now() - interval '1 minute', null),
        ('Reminder', false, now() + interval '1 day', null);
    `);
    const migration = await readFile("database/002_schedule.sql", "utf8");
    const statements = Array.from(
      migration.matchAll(/\$job\$([\s\S]*?)\$job\$/g),
      (match) => match[1],
    );
    assert.equal(statements.length, 2);
    await db.exec(statements[0]);
    const delivered = await db.query<{ count: number }>(
      "select count(*)::int as count from public.memories where delivered is not null",
    );
    assert.equal(delivered.rows[0].count, 1);

    await db.exec(statements[1]);
    assert.equal((await db.query("select * from net.requests")).rows.length, 0);
    await db.exec("insert into memento_jobs.queue values(now())");
    await db.exec(statements[1]);
    assert.deepEqual((await db.query("select * from net.requests")).rows, [
      {
        url: "https://app.example.test/api/jobs/index",
        headers: { Authorization: "Bearer fixture-secret" },
        body: {},
        timeout_milliseconds: 50000,
      },
    ]);
  } finally {
    await db.close();
  }
});
