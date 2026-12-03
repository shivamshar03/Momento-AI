import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { useWorkspace, ask } from "../src/lib/client/workspace";
import { defaults } from "../src/lib/account";
import { deviceCreateConversation, deviceAddTurn, deviceConversationTurns, deviceDeleteConversation } from "../src/lib/client/device-conversations";
import { personInput, personRecord, personProfileChanges, selectRelevantPeople, birthdayReminder, anniversaryReminder, followUpReminder, interactionInput } from "../src/lib/people";
import { devicePeople, deviceSavePerson, deviceRemovePerson, deviceApprovedPeople } from "../src/lib/client/device-people";

const person = { name: "Asha", relationship: "Friend", email: "asha@example.test", phone: "12345", birthday: "1990-02-28", anniversary: null, occupation: "", interests: "", allow_ai: false, notes: "Enjoys hiking" };
test("people inputs validate names, email and dates", () => {
  assert.equal(personInput.safeParse(person).success, true);
  assert.equal(personInput.safeParse({ ...person, name: " " }).success, false);
  assert.equal(personInput.safeParse({ ...person, email: "invalid" }).success, false);
  assert.equal(personInput.safeParse({ ...person, birthday: "2026-02-30" }).success, false);
  assert.equal(interactionInput.safeParse({ occurred_at: "2026-12-03T10:00:00.000Z", kind: "Meeting", notes: "" }).success, true);
  assert.equal(interactionInput.safeParse({ occurred_at: "tomorrow", kind: "Meeting", notes: "" }).success, false);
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


test("birthday reminder picks the next local occurrence and handles leap days", () => {
  const first = birthdayReminder({ name: "Asha", birthday: "1990-05-20" }, new Date(2026, 3, 1, 12));
  assert.ok(first?.due);
  const date = new Date(first.due);
  assert.equal(date.getFullYear(), 2026); assert.equal(date.getMonth(), 4); assert.equal(date.getDate(), 20); assert.equal(date.getHours(), 9);
  const next = birthdayReminder({ name: "Asha", birthday: "1990-05-20" }, new Date(2026, 4, 20, 10));
  assert.equal(new Date(next!.due).getFullYear(), 2027);
  const leap = birthdayReminder({ name: "Leap", birthday: "2000-02-29" }, new Date(2026, 0, 1));
  assert.equal(new Date(leap!.due).getMonth(), 1); assert.equal(new Date(leap!.due).getDate(), 28);
  assert.equal(birthdayReminder({ name: "No date", birthday: null }), null);
});


test("follow-up reminder prepares a one-time next-day draft", () => {
  const draft = followUpReminder({ name: "  Asha  " }, new Date(2026, 11, 31, 18));
  assert.ok(draft?.due);
  const date = new Date(draft.due);
  assert.equal(date.getFullYear(), 2027); assert.equal(date.getMonth(), 0); assert.equal(date.getDate(), 1); assert.equal(date.getHours(), 9);
  assert.equal(draft.title, "Follow up with Asha");
  assert.equal(followUpReminder({ name: " " }), null);
});


test("legacy people edits preserve extended fields unless explicitly provided", () => {
  const { anniversary: _anniversary, occupation: _occupation, interests: _interests, allow_ai: _allow, ...legacy } = person;
  void _anniversary; void _occupation; void _interests; void _allow;
  const parsed = personInput.parse(legacy);
  assert.deepEqual(personProfileChanges(legacy, parsed), {});
  assert.deepEqual(personProfileChanges({ ...legacy, occupation: "" }, parsed), { occupation: "" });
  const stored = personRecord.parse({ ...legacy, id: crypto.randomUUID(), created: "2026-01-01", updated: "2026-01-01", email: "legacy-invalid-address" });
  assert.equal(stored.email, "legacy-invalid-address");
  assert.equal(stored.anniversary, null);
  assert.equal(stored.occupation, "");
});


test("anniversary draft uses the next local occurrence and does not repeat", () => {
  const draft = anniversaryReminder({ name: "Asha", anniversary: "2020-02-29" }, new Date(2026, 0, 1));
  assert.ok(draft?.due);
  const date = new Date(draft.due);
  assert.equal(date.getFullYear(), 2026); assert.equal(date.getMonth(), 1); assert.equal(date.getDate(), 28); assert.equal(date.getHours(), 9);
  assert.equal(draft.title, "Anniversary: Asha");
  assert.equal(anniversaryReminder({ name: "No date", anniversary: null }), null);
});


test("person AI recall selects only individually approved relevant records", () => {
  const approved = { ...person, id: "a", allow_ai: true }, privatePerson = { ...person, id: "b", allow_ai: false };
  assert.deepEqual(selectRelevantPeople([privatePerson, approved], "What do I know about Asha?").map((item) => item.id), ["a"]);
  assert.deepEqual(selectRelevantPeople([approved], "Where is my passport?"), []);
  assert.deepEqual(personProfileChanges({ name: "Asha" }, personInput.parse(person)), {});
  assert.deepEqual(personProfileChanges({ allow_ai: false }, personInput.parse(person)), { allow_ai: false });
});


test("device People recall requires global and per-person approval and resolves sources", async () => {
  const approved = await deviceSavePerson({ ...person, name: "Mira", allow_ai: true });
  const hidden = await deviceSavePerson({ ...person, name: "Mira hidden", allow_ai: false });
  useWorkspace.setState({ managed: false, items: [], preferences: { ...defaults, peopleAiEnabled: false } });
  assert.equal((await ask("Mira")).peopleSources?.length, 0);
  useWorkspace.setState({ preferences: { ...defaults, peopleAiEnabled: true } });
  const answer = await ask("Mira");
  assert.equal(answer.peopleSources?.length, 1);
  assert.equal(answer.peopleSources?.[0].id, approved.id);
  assert.doesNotMatch(answer.answer, /asha@example|12345/);
  const conversation = await deviceCreateConversation("People");
  const without = await deviceAddTurn(conversation.id, "Mira", [], [], []);
  assert.equal(without.people_sources?.length, 0);
  const turn = await deviceAddTurn(conversation.id, "Mira", [], [], await deviceApprovedPeople());
  assert.deepEqual(turn.people_sources, [{ id: approved.id, name: "Mira" }]);
  assert.deepEqual((await deviceConversationTurns(conversation.id))[1].people_sources, turn.people_sources);
  await deviceRemovePerson(approved.id);
  assert.deepEqual((await deviceConversationTurns(conversation.id))[1].people_sources, []);
  await deviceRemovePerson(hidden.id);
  await deviceDeleteConversation(conversation.id);
});
