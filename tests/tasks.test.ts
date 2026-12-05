import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { taskInput, taskOverdue } from "../src/lib/tasks";
import { deviceTasks, deviceSaveTask, deviceRemoveTask } from "../src/lib/client/device-tasks";
const base = { title: "Write report", notes: "", status: "todo" as const, priority: "high" as const, due_date: "2026-12-04" };
test("tasks validate fields and calculate overdue calendar dates", () => {
 assert.ok(taskInput.safeParse(base).success); for (const value of [{ ...base, title: " " }, { ...base, status: "other" }, { ...base, due_date: "0000-01-01" }, { ...base, owner: crypto.randomUUID() }]) assert.equal(taskInput.safeParse(value).success,false);
 assert.equal(taskOverdue(base,"2026-12-05"),true); assert.equal(taskOverdue(base,"2026-12-04"),false); assert.equal(taskOverdue({ ...base, status: "done" },"2026-12-05"),false);
});
test("device tasks persist, page, update status and delete", async () => {
 const first = await deviceSaveTask(base); for (let i=0;i<25;i++) await deviceSaveTask({ ...base, title: `Task ${i}` });
 assert.equal((await deviceTasks(0)).items.length,25); assert.equal((await deviceTasks(0)).nextPage,1); assert.equal((await deviceTasks(1)).items.length,1);
 const updated = await deviceSaveTask({ ...base, status: "done" },first.id); assert.equal(updated.created,first.created); assert.equal(updated.status,"done"); await deviceRemoveTask(first.id); await assert.rejects(deviceRemoveTask(first.id)); await assert.rejects(deviceSaveTask(base,first.id));
});
