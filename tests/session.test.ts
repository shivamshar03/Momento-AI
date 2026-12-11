import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { afterEach, beforeEach, mock, test } from "node:test";
import type { User } from "@supabase/supabase-js";

const require = createRequire(import.meta.url);
const member: User = {
  id: "67cf449a-4706-41d1-9062-ae13569ef6d8",
  email: "member@example.test",
  app_metadata: { provider: "email" },
  user_metadata: {},
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00Z",
};
const defaults = {
  admin: false,
  active: true,
  writable: true,
  ai: true,
  gmail: true,
  push: true,
  preferences: {},
  provider: null,
  model: null,
  gmail_address: null,
  email_activity: true,
  email_due: true,
};
let accounts = new Map<string, typeof defaults>();
let databaseError: Error | undefined;
let databaseCalls = 0;
let provisions = 0;
let matchingAuthUser = true;
let refreshes = 0;
let recoveryRedirect: string | null = null;
let signupRedirect: string | null = null;
const cookieValues = new Map<string, string>();
const cookieOptions: Record<string, unknown>[] = [];

const headersPath = require.resolve("next/headers");
require(headersPath);
require.cache[headersPath]!.exports = {
  cookies: async () => ({
    getAll: () =>
      Array.from(cookieValues, ([name, value]) => ({ name, value })),
    set: (name: string, value: string, options: Record<string, unknown>) => {
      cookieOptions.push(options);
      if (options.maxAge === 0) cookieValues.delete(name);
      else cookieValues.set(name, value);
    },
  }),
  headers: async () => new Headers({ origin: "https://app.example.test" }),
};
const databasePath = require.resolve("../src/lib/server/db.ts");
const databaseExports = require(databasePath);
require.cache[databasePath]!.exports = {
  ...databaseExports,
  db:
    () =>
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      databaseCalls++;
      if (databaseError) throw databaseError;
      const owner = String(values[0]);
      if (strings.join("").includes("insert into")) {
        provisions++;
        if (matchingAuthUser && !accounts.has(owner))
          accounts.set(owner, { ...defaults });
        return [];
      }
      const account = accounts.get(owner);
      return account ? [account] : [];
    },
};
const { GET } =
  require("../src/app/api/session/route.ts") as typeof import("../src/app/api/session/route");
const { signIn, signOut, requestPasswordReset } =
  require("../src/app/actions.ts") as typeof import("../src/app/actions");
const { identity } =
  require("../src/lib/server/auth.ts") as typeof import("../src/lib/server/auth");

function session(expiresAt = Math.floor(Date.now() / 1000) + 3600) {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return {
    access_token:
      encode({ alg: "HS256", typ: "JWT" }) +
      "." +
      encode({ sub: member.id, exp: expiresAt }) +
      ".synthetic-signature",
    refresh_token: "synthetic-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expiresAt,
    user: member,
  };
}

beforeEach(() => {
  accounts = new Map([[member.id, { ...defaults }]]);
  cookieValues.clear();
  cookieOptions.length = 0;
  databaseError = undefined;
  databaseCalls = provisions = refreshes = 0;
  matchingAuthUser = true;
  recoveryRedirect = signupRedirect = null;
  process.env.MEMENTO_MODE = "managed";
  process.env.SUPABASE_URL = "https://project.example.test";
  process.env.SUPABASE_PUBLISHABLE_KEY = "synthetic-publishable-key";
  process.env.MEMENTO_LLM_PROVIDERS = "{}";
  process.env.MEMENTO_SITE_URL = "https://momento-io.vercel.app";
  Object.assign(process.env, { NODE_ENV: "production" });
  mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.origin, "https://project.example.test");
    if (url.pathname.endsWith("/token")) {
      if (url.searchParams.get("grant_type") === "refresh_token") refreshes++;
      return Response.json(session());
    }
    if (url.pathname.endsWith("/user")) return Response.json(member);
    if (url.pathname.endsWith("/logout")) return Response.json({});
    if (url.pathname.endsWith("/recover")) {
      recoveryRedirect = url.searchParams.get("redirect_to");
      return Response.json({});
    }
    if (url.pathname.endsWith("/signup")) {
      signupRedirect = url.searchParams.get("redirect_to");
      return Response.json({ user: member });
    }
    throw new Error("Unexpected authentication endpoint in test");
  });
});

afterEach(() => mock.restoreAll());

const request = () => new Request("https://app.example.test/api/session");
const login = () => signIn("login", member.email!, "synthetic-password");

test("unauthenticated session returns 401 before attempting a database query", async () => {
  databaseError = new Error("The database should not be queried");
  const response = await GET(request());
  assert.equal(response.status, 401);
  assert.equal(
    (await response.json()).error,
    "Sign in to open your workspace.",
  );
  assert.equal(databaseCalls, 0);
});

test("sign-in creates secure HTTP-only cookies and fresh requests retain the session", async () => {
  assert.equal((await login()).error, undefined);
  assert.ok(cookieValues.size > 0);
  assert.ok(
    cookieOptions.every(
      (options) =>
        options.httpOnly && options.secure && options.sameSite === "lax",
    ),
  );
  for (let refresh = 0; refresh < 2; refresh++) {
    const response = await GET(request());
    assert.equal(response.status, 200);
    const account = await response.json();
    assert.equal(account.name, "member");
    assert.equal(account.userId, member.id);
    assert.equal(account.access.admin, false);
    assert.equal(account.preferences.home, "Overview");
    assert.ok(!JSON.stringify(account).includes("synthetic-refresh-token"));
  }
});

test("expired cookie sessions refresh through Supabase and sign-out clears them", async () => {
  await login();
  const cookieName = Array.from(cookieValues.keys()).find((name) =>
    name.endsWith("auth-token"),
  );
  assert.ok(cookieName);
  cookieValues.set(
    cookieName,
    "base64-" +
      Buffer.from(
        JSON.stringify(session(Math.floor(Date.now() / 1000) - 60)),
      ).toString("base64url"),
  );
  assert.equal((await GET(request())).status, 200);
  assert.equal(refreshes, 1);
  await signOut();
  assert.equal((await GET(request())).status, 401);
});

test("suspended accounts stay suspended and administrator permissions remain intact", async () => {
  await login();
  accounts.set(member.id, { ...defaults, admin: true, active: false });
  assert.equal((await GET(request())).status, 403);
  assert.equal(accounts.get(member.id)?.active, false);
  assert.equal(accounts.get(member.id)?.admin, true);
  assert.equal(provisions, 0);
  accounts.set(member.id, { ...defaults, admin: true, writable: false });
  const account = await (await GET(request())).json();
  assert.equal(account.access.admin, true);
  assert.equal(account.access.writable, false);
  assert.equal((await identity(request(), "admin")).access.admin, true);
});

test("a verified missing account is provisioned idempotently with regular permissions", async () => {
  await login();
  accounts.clear();
  const responses = await Promise.all([GET(request()), GET(request())]);
  assert.ok(responses.every((response) => response.status === 200));
  assert.equal(accounts.size, 1);
  assert.equal(accounts.get(member.id)?.admin, false);
  await GET(request());
  assert.equal(accounts.size, 1);
});

test("a missing Auth identity in the SQL database gives an actionable initialization failure", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  await login();
  accounts.clear();
  matchingAuthUser = false;
  const response = await GET(request());
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "account_provisioning");
  assert.equal(accounts.size, 0);
  assert.equal(log.mock.callCount(), 1);
});

test("missing schema and temporary database failures are logged at the account stage", async (t) => {
  const logs: string[] = [];
  t.mock.method(console, "error", (message: string) => logs.push(message));
  await login();
  for (const code of ["42P01", "ECONNRESET"]) {
    databaseError = Object.assign(new Error("private backend detail"), {
      code,
    });
    const response = await GET(request());
    assert.equal(response.status, 503);
    const body = await response.json();
    const log = JSON.parse(logs.at(-1)!);
    assert.equal(log.operation, "account.load");
    assert.equal(log.endpoint, "/api/session");
    assert.equal(log.requestId, body.requestId);
    assert.ok(!JSON.stringify([log, body]).includes("private backend detail"));
  }
});

test("invalid optional provider configuration is identified without exposing its value", async (t) => {
  const logs: string[] = [];
  t.mock.method(console, "error", (message: string) => logs.push(message));
  await login();
  process.env.MEMENTO_LLM_PROVIDERS = "private-invalid-json";
  const response = await GET(request());
  assert.equal(response.status, 503);
  assert.equal(JSON.parse(logs[0]).operation, "session.providers");
  assert.ok(!logs[0].includes("private-invalid-json"));
});

test("signup and recovery request the configured production callback", async () => {
  await signIn("register", member.email!, "synthetic-password");
  await requestPasswordReset(member.email!);
  assert.equal(signupRedirect, "https://momento-io.vercel.app/auth/confirm");
  assert.equal(recoveryRedirect, "https://momento-io.vercel.app/auth/confirm");
});

test("local signup and recovery use the configured development origin", async () => {
  Object.assign(process.env, {
    NODE_ENV: "development",
    MEMENTO_SITE_URL: "http://localhost:3000",
  });
  await signIn("register", member.email!, "synthetic-password");
  await requestPasswordReset(member.email!);
  assert.equal(signupRedirect, "http://localhost:3000/auth/confirm");
  assert.equal(recoveryRedirect, "http://localhost:3000/auth/confirm");
});
