import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { goalInput, goalPercent, goalReminder, milestoneInput } from "../src/lib/goals";
import { deviceSaveGoal, deviceGoals, deviceGetGoal, deviceRemoveGoal } from "../src/lib/client/device-goals";
const input = { title: "Read books", description: "", target: 12, progress: 1, unit: "books", target_date: "2027-01-01", completed: false };
test("goals validate integer progress and display bounded progress", () => {
  assert.equal(goalInput.safeParse(input).success, true); for (const value of [{ ...input, target: 0 }, { ...input, progress: -1 }, { ...input, progress: 1.5 }, { ...input, target_date: "2026-02-30" }, { ...input, target_date: "0000-01-01" }, { ...input, owner: crypto.randomUUID() }]) assert.equal(goalInput.safeParse(value).success, false);
  assert.equal(goalInput.safeParse({ ...input, priority: "urgent" }).success, false); assert.equal(Object.hasOwn(goalInput.parse(input), "priority"), false);
  assert.equal(milestoneInput.safeParse({ title: " ", completed: false }).success, false); assert.equal(milestoneInput.safeParse({ title: "Read", completed: false, owner: crypto.randomUUID() }).success, false);
  assert.equal(goalPercent(input), 8); assert.equal(goalPercent({ target: 2, progress: 3 }), 100);
});
test("device goals persist, paginate, edit and delete", async () => {
  const first = await deviceSaveGoal(input); for (let i = 0; i < 25; i++) await deviceSaveGoal({ ...input, title: `Goal ${i}` });
  assert.equal((await deviceGoals(0)).items.length, 25); assert.equal((await deviceGoals(0)).nextPage, 1); assert.equal((await deviceGoals(1)).items.length, 1);
  assert.equal((await deviceGetGoal(first.id)).item.title, "Read books");
  await assert.rejects(deviceGetGoal("not-an-id"));
  await deviceSaveGoal({ ...input, priority: "high", horizon: "long" }, first.id);
  const changed = await deviceSaveGoal({ ...input, progress: 12, completed: true }, first.id); assert.equal(changed.priority, "high"); assert.equal(changed.horizon, "long"); assert.equal(changed.created, first.created); assert.equal(changed.completed, true);
  await deviceRemoveGoal(first.id); await assert.rejects(deviceGetGoal(first.id)); await assert.rejects(deviceRemoveGoal(first.id)); await assert.rejects(deviceSaveGoal(input, first.id));
});

test("goal reminders are reviewed one-time drafts only for incomplete future goals", () => {
  const now = new Date(2026, 11, 1, 10), draft = goalReminder(input, now); assert.ok(draft);
  assert.equal(draft.title, "Goal target: Read books"); assert.equal(new Date(draft.due).getHours(), 9);
  assert.equal(goalReminder({ ...input, completed: true }, now), null); assert.equal(goalReminder({ ...input, target_date: null }, now), null); assert.equal(goalReminder({ ...input, target_date: "2026-01-01" }, now), null);
});
