import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
test("offline worker caches only the public notice and preserves network-first navigations", async () => {
  type Event = { waitUntil?: (p: Promise<unknown>) => void; request?: { method: string; mode: string; url: string }; respondWith?: (p: Promise<unknown>) => void };
  const handlers: Record<string, (event: Event) => void> = {}, added: string[] = [], deleted: string[] = []; let fail = false, cached = true;
  const self = { location: { origin: "https://momento.test" }, addEventListener: (name: string, handler: (event: Event) => void) => { handlers[name] = handler; } };
  const caches = { open: async () => ({ add: async (url: string) => { added.push(url); }, match: async (url: string) => url === "/offline.html" && cached ? "offline notice" : undefined }), keys: async () => ["memento-offline-v0", "memento-offline-v1", "unrelated-cache"], delete: async (key: string) => { deleted.push(key); } };
  const fetch = async () => { if (fail) throw new Error("offline"); return "network response"; };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, caches, fetch, URL, Response, Promise });
  let pending: Promise<unknown> | undefined; handlers.install({ waitUntil: (p) => { pending = p; } }); await pending; assert.deepEqual(added, ["/offline.html"]);
  handlers.activate({ waitUntil: (p) => { pending = p; } }); await pending; assert.deepEqual(deleted, ["memento-offline-v0"]);
  const request = { method: "GET", mode: "navigate", url: "https://momento.test/" }; handlers.fetch({ request, respondWith: (p) => { pending = p; } }); assert.equal(await pending, "network response");
  fail = true; handlers.fetch({ request, respondWith: (p) => { pending = p; } }); assert.equal(await pending, "offline notice");
  cached = false; handlers.fetch({ request, respondWith: (p) => { pending = p; } }); assert.equal((await pending as Response).type, "error");
  for (const other of [{ ...request, mode: "cors", url: "https://momento.test/api/memories" }, { ...request, method: "POST" }, { ...request, url: "https://other.test/" }]) { pending = undefined; handlers.fetch({ request: other, respondWith: (p) => { pending = p; } }); assert.equal(pending, undefined); }
});
