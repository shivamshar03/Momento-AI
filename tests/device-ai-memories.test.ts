import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { useWorkspace, ask } from "../src/lib/client/workspace";
import { defaults } from "../src/lib/account";
import { deviceAiMemoryPage, deviceAiMemoryVersions, deviceRemoveAiMemory, deviceSaveAiMemory, deviceRecallAiMemories } from "../src/lib/client/device-ai-memories";

test("device AI memories stay local, retain prior edits and delete history", async () => {
  const input = { title: "Favorite color", content: "Blue", category: "Preference", provenance: "Me", confidence: "verified" as const, importance: 3, include_in_ai: false };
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


test("device recall requires global and per-memory approval", async () => {
  const base = { title: "Favorite beverage", content: "Jasmine tea", category: "Preference", provenance: "Me", confidence: "verified" as const, importance: 3, include_in_ai: false };
  const item = await deviceSaveAiMemory(base);
  assert.deepEqual(await deviceRecallAiMemories("favorite beverage"), []);
  useWorkspace.setState({ managed: false, items: [], preferences: { ...defaults, aiMemoryEnabled: false } });
  await deviceSaveAiMemory({ ...base, include_in_ai: true }, item.id);
  assert.equal((await ask("favorite beverage")).aiSources?.length, 0);
  useWorkspace.setState({ preferences: { ...defaults, aiMemoryEnabled: true } });
  const found = await ask("favorite beverage");
  assert.equal(found.answer, "Jasmine tea");
  assert.equal(found.aiSources?.[0].id, item.id);
  await deviceSaveAiMemory({ ...base, include_in_ai: false }, item.id);
  assert.equal((await ask("favorite beverage")).aiSources?.length, 0);
  await deviceRemoveAiMemory(item.id);
});
