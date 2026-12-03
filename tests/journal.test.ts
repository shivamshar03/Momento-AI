import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { journalInput } from "../src/lib/journal";
import { deviceJournal, deviceSaveJournal, deviceRemoveJournal } from "../src/lib/client/device-journal";
const input = { title: "Today", entry_date: "2026-12-04", content: "Private thoughts\nSecond line", mood: "good" as const };
test("journal entries validate content, dates, moods and ownership input", () => {
  assert.equal(journalInput.safeParse(input).success, true);
  for (const value of [{ ...input, content: " " }, { ...input, entry_date: "2026-02-30" }, { ...input, entry_date: "0000-01-01" }, { ...input, mood: "unknown" }, { ...input, owner: crypto.randomUUID() }]) assert.equal(journalInput.safeParse(value).success, false);
});
test("device journal persists, paginates, edits and deletes entries", async () => {
  const first = await deviceSaveJournal(input); for (let i = 0; i < 25; i++) await deviceSaveJournal({ ...input, title: `Entry ${i}` });
  assert.equal((await deviceJournal(0)).items.length, 25); assert.equal((await deviceJournal(0)).nextPage, 1); assert.equal((await deviceJournal(1)).items.length, 1);
  assert.equal((await deviceJournal(0, "THOUGHTS")).items.length, 25); assert.equal((await deviceJournal(1, "thoughts")).items.length, 1); assert.equal((await deviceJournal(0, "50%")).items.length, 0);
  assert.equal((await deviceJournal(0, "", "good")).items.length, 25); assert.equal((await deviceJournal(0, "", "low")).items.length, 0);
  const changed = await deviceSaveJournal({ ...input, content: "Updated" }, first.id); assert.equal(changed.created, first.created); assert.equal(changed.content, "Updated");
  await deviceRemoveJournal(first.id); await assert.rejects(deviceRemoveJournal(first.id)); await assert.rejects(deviceSaveJournal(input, first.id));
});
