import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceSave, deviceRemove, deviceList } from "../src/lib/client/device";
import { deviceJournal, deviceJournalTags, deviceJournalFiles, deviceLinkJournalFile, deviceUnlinkJournalFile, deviceRemoveJournal } from "../src/lib/client/device-journal";
test("journal attachment upgrade preserves entries and tags and handles stale files", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const r = indexedDB.open("memento-journal-v1", 2); r.onupgradeneeded = () => { const db = r.result; db.createObjectStore("entries", { keyPath: "id" }).add({ id, title: "Entry", entry_date: "2026-12-01", content: "Thought", mood: "", created: now, updated: now }); db.createObjectStore("tags", { keyPath: ["entry_id", "label"] }).createIndex("entry", "entry_id"); r.transaction!.objectStore("tags").add({ entry_id: id, label: "Personal", created: now }); }; r.onerror = () => reject(r.error); r.onsuccess = () => { r.result.close(); resolve(); }; });
  assert.equal((await deviceJournal(0)).items[0].id, id); assert.equal((await deviceJournalTags(id))[0].label, "Personal");
  const value = { title: "Attachment", kind: "File" as const, collection: "Personal" as const, content: "", url: "", due: null, done: false, pinned: false };
  const file = await deviceSave(value, undefined, new File(["file"], "note.txt")); await deviceLinkJournalFile(id, file.id); assert.equal((await deviceJournalFiles(id))[0].file?.title, "Attachment");
  await assert.rejects(deviceLinkJournalFile(id, file.id)); await assert.rejects(deviceLinkJournalFile(crypto.randomUUID(), file.id)); await deviceRemove(file.id); assert.equal((await deviceJournalFiles(id))[0].file, null); await assert.rejects(deviceLinkJournalFile(id, file.id)); await deviceUnlinkJournalFile(id, file.id);
  const another = await deviceSave(value, undefined, new File(["file"], "note.txt")); await deviceLinkJournalFile(id, another.id); await deviceRemoveJournal(id); assert.equal((await deviceJournalFiles(id)).length, 0); assert.equal((await deviceJournalTags(id)).length, 0); assert.ok((await deviceList()).some((item) => item.id === another.id));
});
