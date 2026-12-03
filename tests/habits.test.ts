import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { habitInput } from "../src/lib/habits";
import { deviceSaveHabit, deviceHabits, deviceSetHabitCheckin, deviceRemoveHabit } from "../src/lib/client/device-habits";
const input = { title: "Walk", notes: "", archived: false };
test("habit validation rejects invalid and owner-controlled data", () => {
  assert.equal(habitInput.safeParse(input).success, true); assert.equal(habitInput.safeParse({ ...input, title: " " }).success, false); assert.equal(habitInput.safeParse({ ...input, owner: crypto.randomUUID() }).success, false);
});
test("device check-ins are date-specific, idempotent and cascade with habit", async () => {
  const habit = await deviceSaveHabit(input); await deviceSetHabitCheckin(habit.id, "2026-12-04", true); await deviceSetHabitCheckin(habit.id, "2026-12-04", true);
  assert.equal((await deviceHabits(0, "2026-12-04")).items[0].checked, true); assert.equal((await deviceHabits(0, "2026-12-05")).items[0].checked, false);
  await deviceSaveHabit({ ...input, archived: true }, habit.id); await assert.rejects(deviceSetHabitCheckin(habit.id, "2026-12-05", true));
  await deviceSetHabitCheckin(habit.id, "2026-12-04", false); assert.equal((await deviceHabits(0, "2026-12-04")).items[0].checked, false);
  await deviceSaveHabit(input, habit.id); await deviceSetHabitCheckin(habit.id, "2026-12-05", true); await deviceRemoveHabit(habit.id);
  assert.equal((await deviceHabits(0, "2026-12-05")).items.length, 0); await assert.rejects(deviceSetHabitCheckin(habit.id, "2026-12-05", true));
  await new Promise<void>((resolve, reject) => { const req = indexedDB.open("memento-habits-v1", 1); req.onsuccess = () => { const db = req.result, query = db.transaction("checkins").objectStore("checkins").count(); query.onsuccess = () => { assert.equal(query.result, 0); db.close(); resolve(); }; query.onerror = () => reject(query.error); }; req.onerror = () => reject(req.error); });
});
