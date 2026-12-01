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

test("reminder notifications identify the item and snooze the displayed occurrence", async () => {
  type Event = { data?: { json: () => unknown }; action?: string; notification?: { data: unknown; close: () => void }; waitUntil: (p: Promise<void>) => void };
  type Options = { body: string; actions: { action: string; title: string }[]; data: unknown };
  const handlers: Record<string, (event: Event) => void> = {};
  const shown: { title: string; options: Options }[] = [];
  const requests: { url: string; options: { body: string } }[] = [];
  const self = {
    location: { origin: "https://memento.test" },
    addEventListener: (name: string, handler: (event: Event) => void) => { handlers[name] = handler; },
    registration: { showNotification: async (title: string, options: Options) => { shown.push({ title, options }); } },
    clients: { matchAll: async () => [], openWindow: async () => {} },
  };
  const fetch = async (url: string, options: { body: string }) => { requests.push({ url, options }); return { ok: true }; };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, fetch, encodeURIComponent });
  let pending: Promise<void> | undefined;
  handlers.push({ data: { json: () => ({ id: "abc", due: "2026-12-01T10:00:00.000Z", title: "Pay bill", snoozeMinutes: 35 }) }, waitUntil: (p: Promise<void>) => { pending = p; } });
  await pending;
  assert.equal(shown[0].options.body, "Pay bill");
  assert.equal(shown[0].options.actions.length, 2);
  assert.equal(shown[0].options.actions[0].action, "complete");
  assert.equal(shown[0].options.actions[1].title, "Snooze 35 min");
  handlers.notificationclick({ action: "snooze", notification: { data: shown[0].options.data, close() {} }, waitUntil: (p: Promise<void>) => { pending = p; } });
  await pending;
  assert.equal(requests[0].url, "/api/memories/abc/snooze");
  assert.deepEqual(JSON.parse(requests[0].options.body), { minutes: 35, due: "2026-12-01T10:00:00.000Z" });
  handlers.notificationclick({ action: "complete", notification: { data: shown[0].options.data, close() {} }, waitUntil: (p: Promise<void>) => { pending = p; } });
  await pending;
  assert.equal(requests[1].url, "/api/memories/abc/complete");
  assert.deepEqual(JSON.parse(requests[1].options.body), { due: "2026-12-01T10:00:00.000Z" });
  handlers.notificationclick({ action: "snooze-20", notification: { data: shown[0].options.data, close() {} }, waitUntil: (p: Promise<void>) => { pending = p; } });
  await pending;
  assert.equal(JSON.parse(requests[2].options.body).minutes, 20);
});
