import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceTaskSearch, deviceTaskSearchSummary, deviceSaveTask } from "../src/lib/client/device-tasks";
import { taskSearchInput } from "../src/lib/tasks";

test("task search validates bounded input and literal wildcard characters", () => {
  assert.ok(taskSearchInput.safeParse({ query: "a%_", page: 0 }).success);
  assert.equal(taskSearchInput.safeParse({ query: " ", page: 0 }).success, false);
  assert.equal(taskSearchInput.safeParse({ query: "x".repeat(121), page: 0 }).success, false);
  assert.equal(taskSearchInput.safeParse({ query: "x", page: -1 }).success, false);
  assert.equal(taskSearchInput.safeParse({ query: "x", page: 0, owner: "other" }).success, false);
});
test("device task search pages records and summary omits private notes", async () => {
  for (let i = 0; i < 26; i++) await deviceSaveTask({ title: `Sample % task ${i}`, notes: "Private notes", status: "todo", priority: "medium", due_date: null });
  const first = await deviceTaskSearchSummary("% task", 0), second = await deviceTaskSearch("% task", 1);
  assert.equal(first.items.length, 25); assert.equal(first.nextPage, 1); assert.equal(second.items.length, 1); assert.equal(second.nextPage, null);
  assert.deepEqual(Object.keys(first.items[0]).sort(), ["due_date", "id", "status", "title"]);
  assert.equal((await deviceTaskSearch("_", 0)).items.length, 0);
  await assert.rejects(deviceTaskSearch("", 0));
});
