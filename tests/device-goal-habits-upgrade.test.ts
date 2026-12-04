import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceGoals, deviceGoalHistory, deviceGoalHabits, deviceGoalHabitPage, deviceLinkGoalHabit, deviceUnlinkGoalHabit, deviceRemoveGoal } from "../src/lib/client/device-goals";
import { deviceSaveHabit, deviceRemoveHabit, deviceGetHabit, deviceHabits } from "../src/lib/client/device-habits";
test("goal habit links preserve old storage and handle missing local habits", async () => {
  const goalId = crypto.randomUUID(), historyId = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const r = indexedDB.open("memento-goals-v1", 3); r.onupgradeneeded = () => { const db = r.result; db.createObjectStore("goals", { keyPath: "id" }).add({ id: goalId, title: "Read", description: "", target: 10, progress: 0, unit: "books", target_date: null, completed: false, created: now, updated: now }); db.createObjectStore("milestones", { keyPath: "id" }).createIndex("goal", "goal_id"); db.createObjectStore("history", { keyPath: "id" }).createIndex("goal", "goal_id"); r.transaction!.objectStore("history").add({ id: historyId, goal_id: goalId, target: 10, progress: 0, unit: "books", completed: false, recorded_at: now }); }; r.onerror = () => reject(r.error); r.onsuccess = () => { r.result.close(); resolve(); }; });
  assert.equal((await deviceGoals(0)).items[0].id, goalId); assert.equal((await deviceGoalHistory(goalId))[0].id, historyId);
  const habit = await deviceSaveHabit({ title: "Reading", notes: "", archived: false }); await deviceLinkGoalHabit(goalId, habit.id); assert.equal((await deviceGoalHabits(goalId))[0].habit?.title, "Reading");
  await assert.rejects(deviceLinkGoalHabit(goalId, habit.id)); await assert.rejects(deviceLinkGoalHabit(crypto.randomUUID(), habit.id));
  await deviceRemoveHabit(habit.id); assert.equal((await deviceGoalHabits(goalId))[0].habit, null); await assert.rejects(deviceLinkGoalHabit(goalId, habit.id)); await deviceUnlinkGoalHabit(goalId, habit.id);
  const another = await deviceSaveHabit({ title: "Walk", notes: "", archived: false }); await deviceLinkGoalHabit(goalId, another.id);
  for (let i = 0; i < 26; i++) await deviceSaveHabit({ title: `Habit ${i}`, notes: "", archived: false });
  const firstPage = await deviceHabits(0, "2026-12-04"), laterPage = await deviceHabits(1, "2026-12-04"); assert.equal(firstPage.nextPage, 1); assert.ok(laterPage.items.length > 0);
  const laterHabit = laterPage.items.find((item) => item.id !== another.id)!; assert.ok(laterHabit); await deviceLinkGoalHabit(goalId, laterHabit.id); assert.ok((await deviceGoalHabits(goalId)).some((item) => item.habit_id === laterHabit.id));
  for (let i = 0; i < 101; i++) { const item = await deviceSaveHabit({ title: `Linked ${i}`, notes: "", archived: false }); await deviceLinkGoalHabit(goalId, item.id); }
  assert.equal((await deviceGoalHabits(goalId)).length, 100);
  const firstLinks = await deviceGoalHabitPage(goalId, 0), fifthLinks = await deviceGoalHabitPage(goalId, 4); assert.equal(firstLinks.items.length, 25); assert.equal(firstLinks.nextPage, 1); assert.equal(fifthLinks.items.length, 3); assert.equal(fifthLinks.nextPage, null); await assert.rejects(deviceGoalHabitPage(goalId, -1));
  await deviceRemoveGoal(goalId); assert.equal((await deviceGoalHabits(goalId)).length, 0); assert.ok(await deviceGetHabit(another.id));
});
