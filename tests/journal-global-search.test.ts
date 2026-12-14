import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceJournalTitleSearch, deviceSaveJournal } from "../src/lib/client/device-journal";
import { journalTitleSearchInput } from "../src/lib/journal";

test("journal title search validates bounded input", () => {
  assert.ok(journalTitleSearchInput.safeParse({ query: "a%_", page: 0 }).success);
  assert.equal(journalTitleSearchInput.safeParse({ query: " ", page: 0 }).success, false);
  assert.equal(journalTitleSearchInput.safeParse({ query: "x".repeat(121), page: 0 }).success, false);
  assert.equal(journalTitleSearchInput.safeParse({ query: "x", page: -1 }).success, false);
  assert.equal(journalTitleSearchInput.safeParse({ query: "x", page: 0, owner: "other" }).success, false);
});
test("device journal title search pages minimal results without searching entry text", async () => {
  for (let i = 0; i < 26; i++) await deviceSaveJournal({ title: `Sample % ${i}`, entry_date: "2024-02-29", content: "Private unique content", mood: "good" });
  const first = await deviceJournalTitleSearch("sample %", 0), second = await deviceJournalTitleSearch("sample %", 1);
  assert.equal(first.items.length, 25); assert.equal(first.nextPage, 1); assert.equal(second.items.length, 1); assert.equal(second.nextPage, null);
  assert.deepEqual(Object.keys(first.items[0]).sort(), ["entry_date", "id", "title"]);
  assert.equal((await deviceJournalTitleSearch("unique content", 0)).items.length, 0);
  assert.equal((await deviceJournalTitleSearch("_", 0)).items.length, 0);
  await assert.rejects(deviceJournalTitleSearch("", 0));
});
