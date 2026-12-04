import { test } from "node:test";
import assert from "node:assert/strict";
import { nextReminderDraft } from "../src/lib/reminder-draft";

test("next reminder drafts preserve local wall time across daylight saving and remain unsaved", () => {
  const previous = process.env.TZ; process.env.TZ = "America/New_York";
  try {
    const item = { kind: "Reminder" as const, title: "Take a break", collection: "Personal" as const, content: "Walk", url: "", due: "2026-03-07T14:00:00.000Z" };
    const next = nextReminderDraft(item, 1); assert.ok(next); assert.equal(next.due, "2026-03-08T13:00:00.000Z"); assert.equal(next.done, false); assert.equal(next.pinned, false); assert.equal(next.content, "Walk"); assert.equal(item.due, "2026-03-07T14:00:00.000Z");
    assert.equal(nextReminderDraft(item, 7)?.due, "2026-03-14T13:00:00.000Z"); assert.equal(nextReminderDraft({ ...item, due: "2026-03-07T07:30:00.000Z" }, 1)?.due, "2026-03-08T07:30:00.000Z"); assert.equal(nextReminderDraft({ ...item, kind: "Note" }, 1), null); assert.equal(nextReminderDraft({ ...item, due: "invalid" }, 1), null); assert.equal(nextReminderDraft({ ...item, due: null }, 1), null);
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
});
