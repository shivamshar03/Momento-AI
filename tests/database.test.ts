import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("server database configuration resolves integration URLs and preserves pool behavior", () => {
  // Run server-only imports under React's server condition in an isolated process.
  const result = spawnSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "--eval",
      `
const assert = require("node:assert/strict");
const { databaseUrl, createPool, db } = require("./src/lib/server/db.ts");
const { isManaged } = require("./src/lib/server/auth.ts");
const { handle, HttpError } = require("./src/lib/server/http.ts");
const { listMemories } = require("./src/lib/server/repository.ts");

async function verify() {
  const names = ["DATABASE_URL", "SUPABASE_POSTGRES_URL", "POSTGRES_URL"];
  const manual = "postgres://manual:example@manual.example.test:6543/postgres?sslmode=require";
  const integration = "postgres://integration:example@integration.example.test:6543/postgres?sslmode=require&supa=base-pooler.x";
  const legacy = "postgres://legacy:example@legacy.example.test:6543/postgres?sslmode=require";
  const cases = [
    [manual, integration, legacy, manual],
    ["  " + manual + "  ", integration, legacy, manual],
    [undefined, integration, legacy, integration],
    ["  ", "  " + integration + "  ", legacy, integration],
    [undefined, integration, undefined, integration],
    [undefined, undefined, legacy, legacy],
    ["", "  ", "  " + legacy + "  ", legacy],
    ["invalid database URL", integration, legacy, "invalid database URL"],
    [undefined, undefined, undefined, undefined],
    ["  ", "", "  ", ""],
  ];
  for (const [primary, supabase, fallback, expected] of cases) {
    const values = [primary, supabase, fallback];
    names.forEach((name, index) => {
      if (values[index] === undefined) delete process.env[name];
      else process.env[name] = values[index];
    });
    assert.equal(databaseUrl(), expected);
    assert.equal(isManaged(), Boolean(expected));
    if (expected) continue;
    assert.throws(createPool, (error) => error instanceof HttpError && error.status === 503);
    assert.throws(db, (error) => error instanceof HttpError && error.status === 503);
    const response = await handle(() => listMemories("00000000-0000-4000-8000-000000000001"));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, "Workspace database is not configured. Set DATABASE_URL, SUPABASE_POSTGRES_URL, or POSTGRES_URL in the deployment.");
  }

  process.env.SUPABASE_POSTGRES_URL = integration;
  process.env.MEMENTO_MODE = "device";
  assert.equal(isManaged(), false);
  process.env.MEMENTO_MODE = "managed";
  assert.equal(isManaged(), true);

  const pool = createPool();
  const cached = db();
  try {
    assert.deepEqual(pool.options.host, ["integration.example.test"]);
    assert.deepEqual(pool.options.port, [6543]);
    assert.equal(pool.options.ssl, "require");
    assert.equal(pool.options.prepare, false);
    assert.equal(pool.options.max, 2);
    assert.equal(pool.options.connect_timeout, 10);
    assert.equal(pool.options.idle_timeout, 20);
    assert.equal(pool.options.connection.supa, "base-pooler.x");
    assert.equal(cached.options.prepare, false);
    assert.equal(cached.options.max, 2);
    assert.deepEqual(cached.options.host, ["integration.example.test"]);
    process.env.DATABASE_URL = manual;
    assert.equal(db(), cached);
  } finally {
    await pool.end();
    await cached.end();
  }

  process.env.DATABASE_URL = "invalid URL containing example-password";
  const response = await handle(async () => createPool());
  assert.equal(response.status, 500);
  assert.equal((await response.json()).error, "The request could not be completed.");
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
      `,
    ],
    {
      encoding: "utf8",
      timeout: 30_000,
      cwd: new URL("../", import.meta.url),
      env: {
        ...process.env,
        MEMENTO_MODE: "",
        SUPABASE_URL: "",
        SUPABASE_PUBLISHABLE_KEY: "",
        DATABASE_URL: "",
        SUPABASE_POSTGRES_URL: "",
        POSTGRES_URL: "",
      },
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
