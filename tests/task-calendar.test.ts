import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceSaveTask, deviceTaskCalendarCounts, deviceTaskDay } from "../src/lib/client/device-tasks";
test("task calendar counts all statuses and pages due tasks within calendar boundaries", async () => {
 const base = { title:"Task",notes:"",status:"todo" as const,priority:"medium" as const,due_date:"2024-02-29" };
 for (let i=0;i<26;i++) await deviceSaveTask({ ...base, title:`Task ${i}`, status:i%2 ? "done" : "todo" }); await deviceSaveTask({ ...base,due_date:"2024-03-01" }); await deviceSaveTask({ ...base,due_date:null });
 assert.deepEqual(await deviceTaskCalendarCounts("2024-02"),[{ day:"2024-02-29",task_count:26 }]); assert.equal((await deviceTaskDay("2024-02-29",0)).items.length,25); assert.equal((await deviceTaskDay("2024-02-29",0)).nextPage,1); assert.equal((await deviceTaskDay("2024-02-29",1)).items.length,1); await assert.rejects(deviceTaskDay("2024-02-30",0));
});
