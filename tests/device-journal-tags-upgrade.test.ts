import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceJournal, deviceJournalTags, deviceAddJournalTag, deviceRemoveJournalTag, deviceRemoveJournal } from "../src/lib/client/device-journal";
import { journalTagInput } from "../src/lib/journal";
test("journal tags upgrade preserves entries and cascades deletion", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const request = indexedDB.open("memento-journal-v1", 1); request.onupgradeneeded = () => request.result.createObjectStore("entries", { keyPath: "id" }).add({ id, title: "Day", entry_date: "2026-12-04", content: "Text", mood: "", created: now, updated: now }); request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
  assert.equal((await deviceJournal(0)).items[0].id, id); assert.deepEqual(await deviceJournalTags(id), []);
  assert.equal(journalTagInput.safeParse({ label: " " }).success, false); assert.equal(journalTagInput.safeParse({ label: "x".repeat(41) }).success, false);
  await deviceAddJournalTag(id, " Personal "); await assert.rejects(deviceAddJournalTag(id, "Personal")); await assert.rejects(deviceAddJournalTag(crypto.randomUUID(), "No"));
  assert.equal((await deviceJournalTags(id))[0].label, "Personal"); assert.equal((await deviceJournal(0, "text", "", "Personal")).items.length, 1); assert.equal((await deviceJournal(0, "text", "", "personal")).items.length, 0); assert.equal((await deviceJournal(0, "text", "good", "Personal")).items.length, 0); await deviceRemoveJournalTag(id, "Personal"); await assert.rejects(deviceRemoveJournalTag(id, "Personal"));
  await deviceAddJournalTag(id, "Retained until deletion"); await deviceRemoveJournal(id); assert.deepEqual(await deviceJournalTags(id), []);
});
