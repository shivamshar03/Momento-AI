import { test } from "node:test";
import assert from "node:assert/strict";
import { navigationGroups, visibleNavigation } from "../src/lib/navigation";

test("navigation groups contain each implemented destination once and respect AI access", () => {
  const expected = ["Overview", "All memories", "Pinned", "Reminders", "Tasks", "People", "Locations", "Finance", "Subscriptions", "Goals", "Habits", "Journal", "Timeline", "Connections", "Ask Memento", "AI memories"];
  const labels = navigationGroups.flatMap((group) => [...group.items]);
  assert.deepEqual([...labels].sort(), [...expected].sort());
  assert.equal(new Set(labels).size, labels.length);
  const items = expected.map((label) => [label, label] as const);
  const visible = navigationGroups.flatMap((group) => visibleNavigation(items, group.items, false).map(([label]) => label));
  assert.equal(visible.length, expected.length - 2);
  assert.ok(!visible.includes("Ask Memento") && !visible.includes("AI memories"));
  assert.equal(navigationGroups.flatMap((group) => visibleNavigation(items, group.items, true)).length, expected.length);
});
