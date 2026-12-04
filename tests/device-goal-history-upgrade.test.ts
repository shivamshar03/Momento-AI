import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceGoals, deviceGoalHistory, deviceSaveGoal, deviceRemoveGoal, deviceMilestones } from "../src/lib/client/device-goals";
test("goal history upgrade preserves records, records meaningful changes and cascades on deletion", async () => {
  const id = crypto.randomUUID(), milestoneId = crypto.randomUUID(), now = new Date().toISOString(), base = { title: "Read", description: "", target: 12, progress: 1, unit: "books", target_date: null, completed: false };
  await new Promise<void>((resolve, reject) => { const r = indexedDB.open("memento-goals-v1", 2); r.onupgradeneeded = () => { r.result.createObjectStore("goals", { keyPath: "id" }).add({ ...base, id, created: now, updated: now }); r.result.createObjectStore("milestones", { keyPath: "id" }).createIndex("goal", "goal_id"); r.transaction!.objectStore("milestones").add({ id: milestoneId, goal_id: id, title: "First", completed: false, created: now, updated: now }); }; r.onerror = () => reject(r.error); r.onsuccess = () => { r.result.close(); resolve(); }; });
  assert.equal((await deviceGoals(0)).items[0].id, id); assert.equal((await deviceMilestones(id))[0].id, milestoneId); assert.equal((await deviceGoalHistory(id)).length, 0);
  await deviceSaveGoal({ ...base, title: "New title" }, id); assert.equal((await deviceGoalHistory(id)).length, 0);
  await deviceSaveGoal({ ...base, progress: 2 }, id); await deviceSaveGoal({ ...base, progress: 2, completed: true }, id);
  const history = await deviceGoalHistory(id); assert.equal(history.length, 2); assert.deepEqual(history.map((row) => row.completed).sort(), [false, true]);
  const newGoal = await deviceSaveGoal(base); assert.equal((await deviceGoalHistory(newGoal.id)).length, 1);
  await deviceRemoveGoal(id); assert.equal((await deviceGoalHistory(id)).length, 0); assert.equal((await deviceMilestones(id)).length, 0); assert.equal((await deviceGoalHistory(newGoal.id)).length, 1);
});
