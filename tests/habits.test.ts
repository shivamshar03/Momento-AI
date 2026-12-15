import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { habitInput, habitScheduled, habitWindowProgress, habitReminder } from "../src/lib/habits";
import { deviceSaveHabit, deviceHabits, deviceHabitForDay, deviceSetHabitCheckin, deviceRemoveHabit, deviceHabitStreak, deviceHabitHistory, deviceHabitScheduledStreak, deviceHabitCalendar } from "../src/lib/client/device-habits";
const input = { title: "Walk", notes: "", archived: false };
test("habit validation rejects invalid and owner-controlled data", () => {
  assert.equal(habitInput.safeParse(input).success, true); assert.equal(habitInput.safeParse({ ...input, schedule_mask: 0 }).success, false); assert.equal(Object.hasOwn(habitInput.parse(input), "schedule_mask"), false); assert.equal(habitInput.safeParse({ ...input, title: " " }).success, false); assert.equal(habitInput.safeParse({ ...input, owner: crypto.randomUUID() }).success, false);
});
test("device check-ins are date-specific, idempotent and cascade with habit", async () => {
  const habit = await deviceSaveHabit({ ...input, schedule_mask: 2 }); await deviceSaveHabit(input, habit.id); assert.equal((await deviceHabits(0, "2026-12-04")).items[0].schedule_mask, 2); await deviceSetHabitCheckin(habit.id, "2026-12-04", true); await deviceSetHabitCheckin(habit.id, "2026-12-04", true);
  assert.equal((await deviceHabitForDay(habit.id, "2026-12-04")).item.checked, true);
  assert.equal((await deviceHabitForDay(habit.id, "2026-12-05")).item.checked, false);
  await assert.rejects(deviceHabitForDay("bad-id", "2026-12-04"));
  await assert.rejects(deviceHabitForDay(habit.id, "2026-02-30"));
  assert.equal((await deviceHabits(0, "2026-12-04")).items[0].checked, true); assert.equal((await deviceHabits(0, "2026-12-05")).items[0].checked, false);
  await deviceSaveHabit({ ...input, archived: true }, habit.id); await assert.rejects(deviceSetHabitCheckin(habit.id, "2026-12-05", true));
  await deviceSetHabitCheckin(habit.id, "2026-12-04", false); assert.equal((await deviceHabits(0, "2026-12-04")).items[0].checked, false);
  await deviceSaveHabit(input, habit.id); await deviceSetHabitCheckin(habit.id, "2026-12-05", true);
  assert.deepEqual(await deviceHabitStreak(habit.id, "2026-12-05"), { count: 1, atLeast: false });
  const history = await deviceHabitHistory(habit.id, "2026-12-05"); assert.equal(history.length, 30); assert.deepEqual(history[0], { day: "2026-12-05", checked: true }); assert.deepEqual(history[1], { day: "2026-12-04", checked: false }); await deviceRemoveHabit(habit.id);
  await assert.rejects(deviceHabitForDay(habit.id, "2026-12-05"));
  assert.equal((await deviceHabits(0, "2026-12-05")).items.length, 0); await assert.rejects(deviceSetHabitCheckin(habit.id, "2026-12-05", true));
  await new Promise<void>((resolve, reject) => { const req = indexedDB.open("memento-habits-v1", 1); req.onsuccess = () => { const db = req.result, query = db.transaction("checkins").objectStore("checkins").count(); query.onsuccess = () => { assert.equal(query.result, 0); db.close(); resolve(); }; query.onerror = () => reject(query.error); }; req.onerror = () => reject(req.error); });
});

test("streaks count consecutive dates ending on the selected day, including leap days", async () => {
  const { habitStreak, streakWindow, habitDay } = await import("../src/lib/habits");
  assert.deepEqual(habitStreak(["2024-02-28", "2024-02-29", "2024-03-01"], "2024-03-01"), { count: 3, atLeast: false });
  assert.deepEqual(habitStreak(["2024-02-28", "2024-03-01"], "2024-03-01"), { count: 1, atLeast: false });
  assert.deepEqual(habitStreak(["2024-02-29"], "2024-03-01"), { count: 0, atLeast: false });
  assert.equal(streakWindow("0001-01-01").start, "0001-01-01"); assert.equal(habitDay.safeParse("0000-01-01").success, false);
  const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 11, 31 - i)).toISOString().slice(0, 10));
  assert.deepEqual(habitStreak(days, "2026-12-31"), { count: 365, atLeast: true });
});

test("history exposes only the selected date and 29 preceding calendar dates", async () => {
  const { habitHistory, historyWindow } = await import("../src/lib/habits");
  assert.deepEqual(historyWindow("2024-03-01"), { start: "2024-02-01", end: "2024-03-01" });
  const history = habitHistory(["2024-02-29", "2024-01-31"], "2024-03-01"); assert.equal(history.length, 30);
  assert.deepEqual(history[1], { day: "2024-02-29", checked: true }); assert.equal(history.some((row) => row.day === "2024-01-31"), false);
  assert.deepEqual(habitHistory(["0001-01-01"], "0001-01-01"), [{ day: "0001-01-01", checked: true }]);
});

test("habit schedules use selected calendar weekdays without blocking other check-ins", () => {
  assert.equal(habitScheduled(2, "2026-12-07"), true); assert.equal(habitScheduled(2, "2026-12-06"), false); assert.equal(habitScheduled(127, "2024-02-29"), true); assert.throws(() => habitScheduled(0, "2026-12-07"));
});

test("scheduled streaks use the current weekdays through the selected date", async () => {
  const { habitScheduledStreak } = await import("../src/lib/habits"); const days = ["2024-03-04", "2024-03-06", "2024-03-11", "2024-03-12"];
  assert.deepEqual(habitScheduledStreak(days, "2024-03-12", 10), { count: 3, atLeast: false });
  assert.deepEqual(habitScheduledStreak(["2024-03-06"], "2024-03-12", 10), { count: 0, atLeast: false });
  const all = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 11, 31 - i)).toISOString().slice(0, 10));
  const bounded = habitScheduledStreak(all, "2026-12-31", 2); assert.equal(bounded.atLeast, true); assert.ok(bounded.count >= 52 && bounded.count <= 53);
  const habit = await deviceSaveHabit({ ...input, schedule_mask: 10 }); for (const day of days) await deviceSetHabitCheckin(habit.id, day, true);
  assert.deepEqual(await deviceHabitScheduledStreak(habit.id, "2024-03-12"), { count: 3, atLeast: false }); assert.deepEqual(await deviceHabitCalendar(habit.id, "2024-03"), ["2024-03-04", "2024-03-06", "2024-03-11", "2024-03-12"]); assert.deepEqual(await deviceHabitCalendar(habit.id, "2024-02"), []); await deviceRemoveHabit(habit.id);
});

test("habit window progress counts only dates in the current schedule", () => {
  const rows = [{ day: "2024-03-04", checked: true }, { day: "2024-03-05", checked: true }, { day: "2024-03-06", checked: false }];
  assert.deepEqual(habitWindowProgress(rows, 10), { scheduled: 2, completed: 1, percent: 50 });
  assert.deepEqual(habitWindowProgress(rows, 1), { scheduled: 0, completed: 0, percent: 0 });
});

test("habit reminder drafts use the next scheduled local 9 AM and require an active habit", () => {
  const mondayBefore = new Date(2026, 11, 7, 8, 0), mondayAfter = new Date(2026, 11, 7, 10, 0), weekly = { ...input, schedule_mask: 2 };
  const first = habitReminder(weekly, mondayBefore); assert.ok(first); const due = new Date(first.due); assert.equal(due.getDate(), 7); assert.equal(due.getHours(), 9);
  const next = habitReminder(weekly, mondayAfter); assert.ok(next); assert.equal(new Date(next.due).getDate(), 14);
  assert.equal(habitReminder({ ...weekly, archived: true }, mondayBefore), null); assert.equal(habitReminder({ ...weekly, schedule_mask: 0 }, mondayBefore), null);
});

test("habit calendar supplies weekday grid and leap-month days", async () => {
  const { habitCalendar } = await import("../src/lib/habits"); const calendar = habitCalendar("2024-02"); assert.equal(calendar.weekday, 4); assert.equal(calendar.days.length, 29); assert.equal(calendar.days.at(-1), "2024-02-29");
});
