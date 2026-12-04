import { test } from "node:test";
import assert from "node:assert/strict";
import { reminderCalendar } from "../src/lib/reminder-calendar";
import type { Memory } from "../src/lib/memory";

test("reminder calendar groups due times by device-local date and includes completed reminders", () => {
  const old = process.env.TZ; process.env.TZ = "America/Los_Angeles";
  try {
    const base: Memory = { id: "a", kind: "Reminder", title: "Reminder", collection: "Personal", content: "", url: "", due: "2027-01-01T01:30:00.000Z", done: false, pinned: false, filename: null, created: "", updated: "" };
    const other = { ...base, id: "b", due: "2027-01-01T04:00:00.000Z", done: true }, next = { ...base, id: "c", due: "2027-01-01T08:00:00.000Z" };
    const calendar = reminderCalendar([other, base, next, { ...base, id: "note", kind: "Note" }, { ...base, id: "bad", due: "invalid" }], "2026-12");
    assert.deepEqual(calendar.groups.get("2026-12-31")?.map((item) => item.id), ["a", "b"]); assert.equal(calendar.groups.size, 1); assert.equal(calendar.days.length, 31);
    assert.deepEqual(reminderCalendar([base, next], "2027-01").groups.get("2027-01-01")?.map((item) => item.id), ["c"]);
    assert.throws(() => reminderCalendar([], "0000-01"));
  } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
});
