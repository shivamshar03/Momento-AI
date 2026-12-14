import { test } from "node:test";
import assert from "node:assert/strict";
import { dashboardDay, dashboardGreeting, dashboardTaskPreview } from "../src/lib/dashboard";

test("dashboard uses local calendar dates and time-aware greetings", () => {
  const morning = new Date(2025, 0, 2, 9), afternoon = new Date(2025, 0, 2, 12), evening = new Date(2025, 0, 2, 18);
  assert.equal(dashboardDay(morning), "2025-01-02");
  assert.equal(dashboardGreeting(morning, "My workspace"), "Good morning");
  assert.equal(dashboardGreeting(afternoon, "  Alex  "), "Good afternoon, Alex");
  assert.equal(dashboardGreeting(evening, ""), "Good evening");
});


test("dashboard task preview is bounded and reports additional pages", () => {
  assert.deepEqual(dashboardTaskPreview([1, 2], null), { items: [1, 2], more: false });
  assert.deepEqual(dashboardTaskPreview([1, 2, 3, 4, 5, 6], null), { items: [1, 2, 3, 4, 5], more: true });
  assert.equal(dashboardTaskPreview([1], 1).more, true);
});


test("goal preview is bounded and indicates additional records", async () => {
  const { dashboardGoalPreview } = await import("../src/lib/dashboard");
  assert.deepEqual(dashboardGoalPreview([1, 2, 3, 4], null), { items: [1, 2, 3], more: true });
  assert.deepEqual(dashboardGoalPreview([1, 2], null), { items: [1, 2], more: false });
  assert.deepEqual(dashboardGoalPreview([1], 1), { items: [1], more: true });
});


test("habit preview is bounded and reports additional pages", async () => {
  const { dashboardHabitPreview } = await import("../src/lib/dashboard");
  assert.deepEqual(dashboardHabitPreview([1, 2, 3, 4], null), { items: [1, 2, 3], more: true });
  assert.deepEqual(dashboardHabitPreview([], null), { items: [], more: false });
  assert.equal(dashboardHabitPreview([1], 1).more, true);
});
