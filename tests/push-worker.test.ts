import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("push events display phone notifications, including test and malformed payloads", async () => {
  type PushEvent = { data: { json: () => unknown }; waitUntil: (promise: Promise<void>) => void };
  type Options = { tag?: string; icon: string };
  const handlers: Record<string, (event: PushEvent) => void> = {};
  const shown: Array<{ title: string; options: Options }> = [];
  const self = {
    addEventListener: (name: string, handler: (event: PushEvent) => void) => { handlers[name] = handler; },
    registration: { showNotification: async (title: string, options: Options) => { shown.push({ title, options }); } },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  for (const data of [{ json: () => ({ test: true }) }, { json: () => { throw new Error("bad data"); } }, { json: () => ({ tag: "reminder-1" }) }]) {
    let pending: Promise<void> | undefined;
    handlers.push({ data, waitUntil: (promise: Promise<void>) => { pending = promise; } });
    await pending;
  }
  assert.equal(shown[0].title, "Memento test notification");
  assert.equal(shown[1].title, "Memento reminder");
  assert.equal(shown[2].options.tag, "reminder-1");
  assert.equal(shown[2].options.icon, "/app-192.png");
});
