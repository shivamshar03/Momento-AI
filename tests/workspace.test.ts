import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { defaults, deviceAccess, type Account } from "../src/lib/account";
import { json, useWorkspace } from "../src/lib/client/workspace";

const account: Account = {
  name: "Test workspace",
  preferences: defaults,
  access: { ...deviceAccess, admin: true, gmail: true, push: true },
  provider: null,
  model: null,
  gmailAddress: null,
  emailActivity: true,
  emailDue: true,
  providers: ["groq"],
  pushKey: null,
};

beforeEach(() => {
  useWorkspace.setState({
    account: null,
    preferences: defaults,
    access: deviceAccess,
    items: [],
    managed: true,
    name: "My workspace",
    ready: false,
    login: false,
    loading: false,
  });
});

test("workspace initialization waits for both session and memories", async (t) => {
  const paths: string[] = [];
  t.mock.method(globalThis, "fetch", async (path: string) => {
    paths.push(path);
    assert.equal(useWorkspace.getState().ready, false);
    return Response.json(path === "/api/session" ? account : []);
  });
  await useWorkspace.getState().load(true);
  assert.deepEqual(paths, ["/api/session", "/api/memories"]);
  assert.equal(useWorkspace.getState().ready, true);
  assert.equal(useWorkspace.getState().account?.name, account.name);
  assert.equal(useWorkspace.getState().loading, false);
});

test("an expired session clears the previous account before showing sign-in", async (t) => {
  useWorkspace.setState({ account, ready: true, access: account.access });
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { error: "Sign in to open your workspace." },
      { status: 401 },
    ),
  );
  await useWorkspace.getState().load(true);
  const state = useWorkspace.getState();
  assert.equal(state.login, true);
  assert.equal(state.ready, true);
  assert.equal(state.account, null);
  assert.equal(state.access.admin, false);
  assert.deepEqual(state.items, []);
  assert.equal(fetch.mock.callCount(), 1);
});

test("suspension and backend failures block initialization and support retry", async (t) => {
  let status = 403;
  t.mock.method(globalThis, "fetch", async (path: string) => {
    if (status !== 200)
      return Response.json(
        { error: "Workspace unavailable" },
        { status, headers: { "x-request-id": "example-request-id" } },
      );
    return Response.json(path === "/api/session" ? account : []);
  });
  for (status of [403, 500, 503]) {
    await assert.rejects(useWorkspace.getState().load(true), {
      message: "Workspace unavailable",
      requestId: "example-request-id",
    });
    const state = useWorkspace.getState();
    assert.equal(state.ready, false);
    assert.equal(state.login, false);
    assert.equal(state.loading, false);
    assert.equal(state.account, null);
  }
  status = 200;
  await useWorkspace.getState().load(true);
  assert.equal(useWorkspace.getState().ready, true);
});

test("a failed memory request does not expose a partially initialized workspace", async (t) => {
  t.mock.method(globalThis, "fetch", async (path: string) =>
    path === "/api/session"
      ? Response.json(account)
      : Response.json({ error: "Database unavailable" }, { status: 503 }),
  );
  await assert.rejects(useWorkspace.getState().load(true));
  assert.equal(useWorkspace.getState().ready, false);
  assert.equal(useWorkspace.getState().account, null);
});

test("simultaneous focus and retry loads share one request sequence", async (t) => {
  const session = Promise.withResolvers<Response>();
  const fetch = t.mock.method(globalThis, "fetch", (path: string) =>
    path === "/api/session"
      ? session.promise
      : Promise.resolve(Response.json([])),
  );
  const first = useWorkspace.getState().load(true);
  const second = useWorkspace.getState().load(true);
  assert.equal(first, second);
  assert.equal(fetch.mock.callCount(), 1);
  session.resolve(Response.json(account));
  await Promise.all([first, second]);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(useWorkspace.getState().loading, false);
});

test("an HTML infrastructure error becomes a safe retryable client error", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response("<html>private infrastructure details</html>", {
        status: 502,
      }),
  );
  await assert.rejects(json("/api/session"), {
    message: "The server is temporarily unavailable. Please retry.",
    status: 502,
  });
});

test("network timeouts clear loading state and allow a subsequent request", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async (_path: string, options: RequestInit) => {
      assert.ok(options.signal);
      throw new DOMException("The request timed out.", "TimeoutError");
    },
  );
  await assert.rejects(useWorkspace.getState().load(true));
  assert.equal(useWorkspace.getState().loading, false);
  assert.equal(useWorkspace.getState().ready, false);
  await assert.rejects(useWorkspace.getState().load(true));
  assert.equal(fetch.mock.callCount(), 2);
});
