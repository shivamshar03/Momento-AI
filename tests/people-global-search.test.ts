import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { devicePeopleSearch, deviceSavePerson } from "../src/lib/client/device-people";

test("device people search pages names and returns only minimal result fields", async () => {
  for (let i = 0; i < 21; i++) await deviceSavePerson({ name: `Sample ${i}`, relationship: "Friend", email: "private@example.test", phone: "", birthday: null, anniversary: null, occupation: "", interests: "", notes: "Private note", allow_ai: false });
  const first = await devicePeopleSearch("sample", 0), second = await devicePeopleSearch("sample", 1);
  assert.equal(first.items.length, 20); assert.equal(first.nextPage, 1); assert.equal(second.items.length, 1); assert.equal(second.nextPage, null);
  assert.deepEqual(Object.keys(first.items[0]).sort(), ["id", "name", "relationship"]);
  assert.equal((await devicePeopleSearch("no match", 0)).items.length, 0);
});
