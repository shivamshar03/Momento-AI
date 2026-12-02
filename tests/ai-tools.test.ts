import { test } from "node:test";
import assert from "node:assert/strict";
import { aiToolArguments } from "../src/lib/ai-tool-schema";
import { executeReadOnlyTool, prepareReminderProposal, parseDeletionProposal, parseUpdateProposal } from "../src/lib/server/ai-tools";
import { preferencesSchema } from "../src/lib/account";

test("AI read-only tools are opt-in and reject untrusted operations and owner overrides", async () => {
  assert.equal(preferencesSchema.parse({}).aiToolsEnabled, false);
  assert.equal(aiToolArguments.safeParse({ name: "delete_memory", arguments: {} }).success, false);
  assert.equal(aiToolArguments.safeParse({ name: "list_due_reminders", arguments: { owner: "other" } }).success, false);
  assert.equal(aiToolArguments.safeParse({ name: "search_memories", arguments: { query: "test", owner: "other" } }).success, false);
  let seen = "";
  const search = async (owner: string, query: string) => { seen = owner + ":" + query; return []; };
  await executeReadOnlyTool("authenticated-owner", "search_memories", '{"query":"passport"}', search);
  assert.equal(seen, "authenticated-owner:passport");
  await assert.rejects(executeReadOnlyTool("authenticated-owner", "delete_memory", "{}", search));
  await assert.rejects(executeReadOnlyTool("authenticated-owner", "search_memories", '{"query":"passport","owner":"other"}', search));
  await assert.rejects(executeReadOnlyTool("authenticated-owner", "search_memories", "not-json", search));
});


test("reminder tools produce only validated unsaved proposals", () => {
  const draft = prepareReminderProposal(JSON.stringify({ title: "Renew insurance", content: "Check policy", collection: "Personal", due: "2027-01-01T10:00:00.000Z" }));
  assert.equal(draft.kind, "Reminder");
  assert.equal(draft.done, false);
  assert.equal(draft.due, "2027-01-01T10:00:00.000Z");
  assert.throws(() => prepareReminderProposal(JSON.stringify({ title: "X", content: "", collection: "Personal", due: "tomorrow" })));
  assert.throws(() => prepareReminderProposal(JSON.stringify({ title: "X", content: "", collection: "Personal", due: "2027-01-01T10:00:00.000Z", owner: "other" })));
});


test("deletion proposals validate IDs and reject extra fields without performing deletion", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  assert.deepEqual(parseDeletionProposal(JSON.stringify({ memory_id: id })), { memory_id: id });
  assert.throws(() => parseDeletionProposal(JSON.stringify({ memory_id: "bad" })));
  assert.throws(() => parseDeletionProposal(JSON.stringify({ memory_id: id, owner: "other" })));
  assert.throws(() => parseDeletionProposal("not-json"));
});


test("update proposals require a source ID and valid, nonempty allowed changes", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  assert.deepEqual(parseUpdateProposal(JSON.stringify({ memory_id: id, changes: { title: "New title" } })), { memory_id: id, changes: { title: "New title" } });
  assert.throws(() => parseUpdateProposal(JSON.stringify({ memory_id: id, changes: {} })));
  assert.throws(() => parseUpdateProposal(JSON.stringify({ memory_id: id, changes: { owner: "other" } })));
  assert.throws(() => parseUpdateProposal(JSON.stringify({ memory_id: id, changes: { kind: "File" } })));
  assert.throws(() => parseUpdateProposal(JSON.stringify({ memory_id: id, changes: { due: "tomorrow" } })));
});
