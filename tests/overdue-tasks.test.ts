import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceOverdueTasks, deviceSaveTask } from "../src/lib/client/device-tasks";
import { overdueTaskPreview, type Task } from "../src/lib/tasks";

test("overdue preview excludes completed and undated tasks, orders oldest first and is bounded", () => {
  const base: Task = { id: "a", title: "Task", notes: "", status: "todo", priority: "medium", due_date: "2024-02-27", created: "", updated: "" };
  const rows: Task[] = [0, 1, 2, 3, 4, 5].map((n) => ({ ...base, id: String(n), title: String(n) }));
  rows.push({ ...base, id: "older", due_date: "2024-02-26" }, { ...base, id: "today", due_date: "2024-02-29" }, { ...base, id: "done", status: "done" }, { ...base, id: "none", due_date: null });
  const result = overdueTaskPreview(rows, "2024-02-29");
  assert.deepEqual(result.items.map((row) => row.id), ["older", "5", "4", "3", "2"]);
  assert.equal(result.more, true);
  assert.throws(() => overdueTaskPreview(rows, "2024-02-30"));
});
test("device overdue tasks reflect saved task state", async () => {
  const task = await deviceSaveTask({ title: "Overdue", notes: "", status: "todo", priority: "medium", due_date: "2024-02-27" });
  assert.equal((await deviceOverdueTasks("2024-02-29")).items[0]?.id, task.id);
  await deviceSaveTask({ title: task.title, notes: task.notes, status: "done", priority: task.priority, due_date: task.due_date }, task.id);
  assert.deepEqual((await deviceOverdueTasks("2024-02-29")).items, []);
});
