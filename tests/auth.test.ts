import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("auth callback verifies invitations and opens password setup", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "--eval",
      `
const assert = require("node:assert/strict");
const authPath = require.resolve("./src/lib/server/auth.ts");
const authExports = require(authPath);
const calls = [];
let managed = true;
let error = null;
require.cache[authPath].exports = {
  ...authExports,
  isManaged: () => managed,
  authClient: async () => ({
    auth: {
      verifyOtp: async (params) => {
        calls.push({ method: "verifyOtp", params });
        return { error };
      },
      exchangeCodeForSession: async (code) => {
        calls.push({ method: "exchangeCodeForSession", code });
        return { error };
      },
    },
  }),
};
const { GET } = require("./src/app/auth/confirm/route.ts");

async function verify() {
  const cases = [
    ["token_hash=example-hash", "email", "/"],
    ["token_hash=example-hash&type=email", "email", "/"],
    ["token_hash=example-hash&type=recovery", "recovery", "/account/password"],
    ["token_hash=example-hash&type=invite", "invite", "/account/password"],
    ["token_hash=example-hash&type=invite&next=https://external.example.test", "invite", "/account/password"],
  ];
  for (const [query, type, destination] of cases) {
    const response = await GET(new Request("https://app.example.test/auth/confirm?" + query));
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), destination);
    assert.deepEqual(calls.pop(), {
      method: "verifyOtp",
      params: { token_hash: "example-hash", type },
    });
  }

  for (const [type, destination] of [["email", "/"], ["recovery", "/account/password"]]) {
    const response = await GET(new Request("https://app.example.test/auth/confirm?code=example-code&type=" + type));
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), destination);
    assert.deepEqual(calls.pop(), { method: "exchangeCodeForSession", code: "example-code" });
  }

  error = { message: "Expired invitation" };
  const expired = await GET(new Request("https://app.example.test/auth/confirm?token_hash=expired-hash&type=invite"));
  assert.equal(expired.headers.get("location"), "/?auth=expired");
  calls.pop();
  const missing = await GET(new Request("https://app.example.test/auth/confirm?type=invite"));
  assert.equal(missing.headers.get("location"), "/?auth=expired");
  assert.equal(calls.length, 0);

  managed = false;
  const device = await GET(new Request("https://app.example.test/auth/confirm?token_hash=example-hash&type=invite"));
  assert.equal(device.headers.get("location"), "/");
  assert.equal(calls.length, 0);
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
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
