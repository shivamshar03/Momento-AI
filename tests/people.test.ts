import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { personInput } from "../src/lib/people";
import { devicePeople, deviceSavePerson, deviceRemovePerson } from "../src/lib/client/device-people";

const person = { name: "Asha", relationship: "Friend", email: "asha@example.test", phone: "12345", birthday: "1990-02-28", notes: "Enjoys hiking" };
test("people inputs validate names, email and dates", () => {
  assert.equal(personInput.safeParse(person).success, true);
  assert.equal(personInput.safeParse({ ...person, name: " " }).success, false);
  assert.equal(personInput.safeParse({ ...person, email: "invalid" }).success, false);
  assert.equal(personInput.safeParse({ ...person, birthday: "2026-02-30" }).success, false);
});
test("device people persist edits, search and deletion", async () => {
  const created = await deviceSavePerson(person);
  const edited = await deviceSavePerson({ ...person, relationship: "Colleague" }, created.id);
  assert.equal(edited.created, created.created);
  assert.equal((await devicePeople("ash", 0)).items[0].relationship, "Colleague");
  assert.equal((await devicePeople("missing", 0)).items.length, 0);
  await deviceRemovePerson(created.id);
  assert.equal((await devicePeople("ash", 0)).items.length, 0);
  await assert.rejects(deviceSavePerson(person, created.id));
});
