import { test } from "node:test";
import assert from "node:assert/strict";
import { timelinePage } from "../src/lib/timeline";
import type { Memory } from "../src/lib/memory";
test("workspace timeline orders and filters creation events by local calendar month", () => {
  const old = process.env.TZ; process.env.TZ = "America/Los_Angeles";
  try {
    const base: Memory = { id: "a", kind: "Note", title: "Memory", collection: "Personal", content: "", url: "", due: null, done: false, pinned: false, filename: null, created: "2027-01-01T01:00:00.000Z", updated: "" };
    const next = { ...base, id: "b", kind: "Reminder" as const, created: "2027-01-01T08:00:00.000Z" }, bad = { ...base, id: "bad", created: "invalid" };
    assert.equal(timelinePage([base, next, bad], 0, { month: "2026-12" }).items[0].day, "2026-12-31"); assert.equal(timelinePage([base, next], 0, { kind: "Reminder" }).items[0].item.id, "b");
    const many = Array.from({ length: 27 }, (_, i) => ({ ...base, id: String(i).padStart(2, "0") })); assert.equal(timelinePage(many, 0).nextPage, 1); assert.equal(timelinePage(many, 1).items.length, 2); assert.equal(timelinePage(many, 20).page, 1); assert.throws(() => timelinePage(many, -1));
  } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
});
