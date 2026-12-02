import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceAiMemoryPage, deviceAiMemoryVersions, deviceRemoveAiMemory, deviceSaveAiMemory } from "../src/lib/client/device-ai-memories";

test("device AI memories stay local, retain prior edits and delete history", async () => {
  const input = { title: "Favorite color", content: "Blue", category: "Preference", provenance: "Me", confidence: "verified" as const, importance: 3, include_in_ai: true };
  const created = await deviceSaveAiMemory(input);
  assert.equal(created.include_in_ai, false);
  const edited = await deviceSaveAiMemory({ ...input, content: "Green" }, created.id);
  assert.equal(edited.created, created.created);
  assert.equal((await deviceAiMemoryVersions(created.id))[0].content, "Blue");
  assert.equal((await deviceAiMemoryPage("green", 0)).items[0].id, created.id);
  assert.equal((await deviceAiMemoryPage("blue", 0)).items.length, 0);
  await deviceSaveAiMemory({ ...input, content: "Green" }, created.id);
  assert.equal((await deviceAiMemoryVersions(created.id)).length, 1);
  await deviceRemoveAiMemory(created.id);
  await assert.rejects(deviceAiMemoryVersions(created.id));
  await assert.rejects(deviceSaveAiMemory(input, created.id));
});
