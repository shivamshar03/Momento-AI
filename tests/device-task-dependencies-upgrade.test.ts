import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceSaveTask, deviceTasks, deviceAddDependency, deviceDependencies, deviceRemoveDependency, deviceRemoveTask, deviceTaskHistory } from "../src/lib/client/device-tasks";
test("dependency upgrade preserves task history, rejects cycles and cascades both sides", async () => {
 const id=crypto.randomUUID(), history=crypto.randomUUID(), now=new Date().toISOString(), base={ title:"A",notes:"",status:"todo" as const,priority:"medium" as const,due_date:null };
 await new Promise<void>((resolve,reject) => { const r=indexedDB.open("memento-tasks-v1",3); r.onupgradeneeded=() => { r.result.createObjectStore("tasks",{keyPath:"id"}).add({ ...base,id,created:now,updated:now }); r.result.createObjectStore("subtasks",{keyPath:"id"}).createIndex("task","task_id"); r.result.createObjectStore("history",{keyPath:"id"}).createIndex("task","task_id"); r.transaction!.objectStore("history").add({ ...base,id:history,task_id:id,recorded_at:now }); }; r.onerror=() => reject(r.error); r.onsuccess=() => { r.result.close(); resolve(); }; });
 assert.equal((await deviceTasks(0)).items[0].id,id); assert.equal((await deviceTaskHistory(id))[0].id,history); const b=await deviceSaveTask({ ...base,title:"B" }), c=await deviceSaveTask({ ...base,title:"C" });
 await deviceAddDependency(id,b.id); await deviceAddDependency(b.id,c.id); await assert.rejects(deviceAddDependency(c.id,id)); await assert.rejects(deviceAddDependency(id,id)); await assert.rejects(deviceAddDependency(id,b.id)); await assert.rejects(deviceAddDependency(id,crypto.randomUUID()));
 assert.equal((await deviceDependencies(id))[0].task?.title,"B"); await deviceRemoveDependency(id,b.id); assert.equal((await deviceDependencies(id)).length,0); await deviceAddDependency(id,b.id); await deviceRemoveTask(b.id); assert.equal((await deviceDependencies(id)).length,0); assert.equal((await deviceDependencies(c.id)).length,0);
});
