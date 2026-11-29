import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { handle, HttpError, inStage } from "../src/lib/server/http";

test("database errors produce correlated, sanitized server logs and safe responses", async (t) => {
  const messages: string[] = [];
  t.mock.method(console, "error", (message: string) => messages.push(message));
  const secret = "private-password-user@example.test-access-token-cookie";
  const databaseError = Object.assign(new Error("Missing table " + secret), {
    code: "42P01",
    query: "select '" + secret + "'",
    parameters: [secret],
    detail: secret,
  });
  databaseError.stack =
    "Error: " + secret + "\n    at secret (src/lib/server/accounts.ts:10:5)";
  const wrapped = new Error("Failed SQL with " + secret, {
    cause: databaseError,
  });
  const response = await handle(
    () =>
      inStage("account.load", async () => {
        throw wrapped;
      }),
    new Request("https://app.example.test/api/session?access_token=" + secret),
  );
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.code, "database_schema");
  assert.match(body.requestId, /^[0-9a-f-]{36}$/);
  assert.equal(response.headers.get("x-request-id"), body.requestId);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(messages.length, 1);
  const log = JSON.parse(messages[0]);
  assert.equal(log.requestId, body.requestId);
  assert.equal(log.endpoint, "/api/session");
  assert.equal(log.operation, "account.load");
  assert.equal(log.postgresCode, "42P01");
  assert.equal(log.category, "database_schema");
  assert.deepEqual(log.stack, ["src/lib/server/accounts.ts:10:5"]);
  assert.ok(!JSON.stringify([body, log]).includes(secret));
  assert.ok(!messages[0].includes("query"));
  assert.ok(!messages[0].includes("parameters"));
});

test("expected authentication failures stay safe and do not create server error logs", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  for (const status of [401, 403]) {
    const response = await handle(() =>
      inStage("auth.validate", async () => {
        throw new HttpError(status, "Access denied.");
      }),
    );
    assert.equal(response.status, status);
    assert.equal((await response.json()).error, "Access denied.");
  }
  assert.equal(log.mock.callCount(), 0);
});

test("unexpected errors omit private messages and dynamic record IDs", async (t) => {
  const messages: string[] = [];
  t.mock.method(console, "error", (message: string) => messages.push(message));
  const secret = "postgresql://private:password@database.test/private";
  const response = await handle(async () => {
    throw new TypeError(secret);
  }, new Request("https://app.example.test/api/memories/private-record-id"));
  assert.equal(response.status, 500);
  assert.equal(
    (await response.json()).error,
    "The request could not be completed.",
  );
  const log = JSON.parse(messages[0]);
  assert.equal(log.endpoint, "/api/memories/[id]");
  assert.ok(!messages[0].includes(secret));
  assert.ok(!messages[0].includes("private-record-id"));
});

test("stored-data validation failures are distinguished from invalid client input", async (t) => {
  const messages: string[] = [];
  t.mock.method(console, "error", (message: string) => messages.push(message));
  const schema = z.object({ name: z.string() });
  const client = await handle(async () => schema.parse({}));
  const server = await handle(() =>
    inStage("session.preferences", () => schema.parse({})),
  );
  assert.equal(client.status, 400);
  assert.equal(server.status, 500);
  assert.equal(JSON.parse(messages[0]).category, "stored_data_validation");
});

test("simultaneous requests keep distinct correlation IDs", async () => {
  const responses = await Promise.all([
    handle(async () => ({})),
    handle(async () => ({})),
  ]);
  assert.notEqual(
    responses[0].headers.get("x-request-id"),
    responses[1].headers.get("x-request-id"),
  );
});
