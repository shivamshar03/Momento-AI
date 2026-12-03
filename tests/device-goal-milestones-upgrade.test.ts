import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceGoals, deviceMilestones, deviceSaveMilestone, deviceRemoveMilestone, deviceRemoveGoal } from "../src/lib/client/device-goals";
test("device milestones upgrade preserves goals and deletes milestones with their goal", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const request = indexedDB.open("memento-goals-v1", 1); request.onupgradeneeded = () => request.result.createObjectStore("goals", { keyPath: "id" }).add({ id, title: "Read", description: "", target: 12, progress: 1, unit: "books", target_date: null, completed: false, created: now, updated: now }); request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
  assert.equal((await deviceGoals(0)).items[0].id, id); assert.deepEqual(await deviceMilestones(id), []);
  const milestone = await deviceSaveMilestone(id, { title: "First book", completed: false });
  assert.equal((await deviceSaveMilestone(id, { title: "First book", completed: true }, milestone.id)).completed, true);
  await assert.rejects(deviceSaveMilestone(crypto.randomUUID(), { title: "No", completed: false })); await assert.rejects(deviceRemoveMilestone(crypto.randomUUID(), milestone.id));
  assert.equal((await deviceGoals(0)).items[0].progress, 1); await deviceRemoveGoal(id); assert.deepEqual(await deviceMilestones(id), []);
});
