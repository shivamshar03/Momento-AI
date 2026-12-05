import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceList, deviceSave, deviceRemove, deviceReminderRecurrence, deviceSetReminderRecurrence, deviceRemoveReminderRecurrence, deviceSnoozeReminder } from "../src/lib/client/device";
test("recurrence upgrade preserves reminders and separates snooze from the schedule", async () => {
  const id = crypto.randomUUID(), created = new Date().toISOString(), original = "2020-01-01T09:00:00.000Z";
  const item = { id, title: "Reminder", kind: "Reminder" as const, collection: "Personal" as const, content: "", url: "", due: original, done: false, pinned: false, filename: null, created, updated: created };
  await new Promise<void>((resolve, reject) => { const r = indexedDB.open("memento-workspace-v1", 5); r.onupgradeneeded = () => { const db = r.result; db.createObjectStore("memories", { keyPath: "id" }).add(item); db.createObjectStore("files"); db.createObjectStore("inventory", { keyPath: "memory_id" }); db.createObjectStore("inventory_history", { keyPath: "id" }).createIndex("memory", "memory_id"); db.createObjectStore("loans", { keyPath: "id" }).createIndex("memory", "memory_id"); db.createObjectStore("locations", { keyPath: "id" }).createIndex("parent", "parent_id"); }; r.onerror = () => reject(r.error); r.onsuccess = () => { r.result.close(); resolve(); }; });
  assert.equal((await deviceList())[0].id, id); await deviceSetReminderRecurrence(id, "daily"); const snoozed = await deviceSnoozeReminder(id, original, 10); assert.equal((await deviceReminderRecurrence(id))?.scheduled_due, original);
  await assert.rejects(deviceSnoozeReminder(id, original, 10)); const advanced = await deviceSave({ ...snoozed, done: true }, id); assert.equal(advanced.done, false); assert.ok(Date.parse(advanced.due!) > Date.now()); assert.equal((await deviceReminderRecurrence(id))?.scheduled_due, advanced.due);
  await assert.rejects(deviceSave({ ...snoozed, done: true }, id));
  await assert.rejects(deviceSave({ ...advanced, kind: "Note" }, id));
  const changed = await deviceSave({ ...advanced, due: "2030-01-01T09:00:00.000Z" }, id); assert.equal((await deviceReminderRecurrence(id))?.scheduled_due, changed.due);
  await deviceRemoveReminderRecurrence(id); assert.equal(await deviceReminderRecurrence(id), null); const completed = await deviceSave({ ...changed, done: true }, id); assert.equal(completed.done, true);
  await deviceRemove(id); assert.equal(await deviceReminderRecurrence(id), null);
});
