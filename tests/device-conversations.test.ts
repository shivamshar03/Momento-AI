import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceConversations, deviceCreateConversation, deviceConversationTurns, deviceRenameConversation, deviceDeleteConversation, deviceAddTurn } from "../src/lib/client/device-conversations";
import { deviceSaveAiMemory, deviceRemoveAiMemory } from "../src/lib/client/device-ai-memories";
import type { Memory } from "../src/lib/memory";

test("device conversations persist turns, search, rename and delete", async () => {
  const memory: Memory = { id: crypto.randomUUID(), title: "Passport", kind: "Item", collection: "Personal", content: "Blue drawer", url: "", due: null, done: false, pinned: false, filename: null, created: new Date().toISOString(), updated: new Date().toISOString() };
  const conversation = await deviceCreateConversation("Travel");
  const first = await deviceAddTurn(conversation.id, "Where is my passport?", [memory]);
  assert.equal(first.answer, "Blue drawer");
  const followup = await deviceAddTurn(conversation.id, "Which drawer?", [memory]);
  assert.equal(followup.source_ids[0], memory.id);
  assert.equal((await deviceConversationTurns(conversation.id)).length, 2);
  assert.equal((await deviceConversations("passport"))[0].id, conversation.id);
  assert.equal((await deviceRenameConversation(conversation.id, "Documents")).title, "Documents");
  assert.equal((await deviceConversations("Documents"))[0].id, conversation.id);
  await assert.rejects(deviceRenameConversation(conversation.id, " "));
  await deviceDeleteConversation(conversation.id);
  await assert.rejects(deviceConversationTurns(conversation.id));
  await assert.rejects(deviceAddTurn(conversation.id, "Question", [memory]));
});


test("device conversations use only explicitly approved AI memories and resolve live titles", async () => {
  const record = await deviceSaveAiMemory({ title: "Favorite drink", content: "Green tea", category: "Preference", provenance: "Me", confidence: "verified", importance: 3, include_in_ai: true });
  const hidden = await deviceSaveAiMemory({ title: "Favorite drink", content: "Private coffee", category: "Preference", provenance: "Me", confidence: "verified", importance: 3, include_in_ai: false });
  const conversation = await deviceCreateConversation("Preferences");
  const withoutConsent = await deviceAddTurn(conversation.id, "favorite drink", [], []);
  assert.equal(withoutConsent.ai_sources?.length, 0);
  const answer = await deviceAddTurn(conversation.id, "favorite drink", [], [record, hidden]);
  assert.equal(answer.answer, "Green tea");
  assert.deepEqual(answer.ai_sources, [{ id: record.id, title: "Favorite drink" }]);
  assert.deepEqual((await deviceConversationTurns(conversation.id))[1].ai_sources, answer.ai_sources);
  await deviceRemoveAiMemory(record.id);
  assert.deepEqual((await deviceConversationTurns(conversation.id))[1].ai_sources, []);
  await deviceRemoveAiMemory(hidden.id);
  await deviceDeleteConversation(conversation.id);
});
