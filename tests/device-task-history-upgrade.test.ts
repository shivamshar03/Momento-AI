import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceTasks, deviceSubtasks, deviceTaskHistory, deviceSaveTask, deviceRemoveTask } from "../src/lib/client/device-tasks";
test("task history upgrade preserves tasks and subtasks and tracks changes", async () => {
 const id=crypto.randomUUID(), sub=crypto.randomUUID(), now=new Date().toISOString(), base={ title:"Task",notes:"",status:"todo" as const,priority:"medium" as const,due_date:null };
 await new Promise<void>((resolve,reject) => { const r=indexedDB.open("memento-tasks-v1",2); r.onupgradeneeded=() => { r.result.createObjectStore("tasks",{keyPath:"id"}).add({ ...base,id,created:now,updated:now }); r.result.createObjectStore("subtasks",{keyPath:"id"}).createIndex("task","task_id"); r.transaction!.objectStore("subtasks").add({ id:sub,task_id:id,title:"Step",done:false,created:now,updated:now }); }; r.onerror=() => reject(r.error); r.onsuccess=() => { r.result.close(); resolve(); }; });
 assert.equal((await deviceTasks(0)).items[0].id,id); assert.equal((await deviceSubtasks(id))[0].id,sub); assert.equal((await deviceTaskHistory(id)).length,0);
 await deviceSaveTask(base,id); assert.equal((await deviceTaskHistory(id)).length,0); await deviceSaveTask({ ...base,status:"done" },id); assert.equal((await deviceTaskHistory(id))[0].status,"done");
 const fresh=await deviceSaveTask(base); assert.equal((await deviceTaskHistory(fresh.id)).length,1); await deviceRemoveTask(id); assert.equal((await deviceTaskHistory(id)).length,0); assert.equal((await deviceSubtasks(id)).length,0); assert.equal((await deviceTaskHistory(fresh.id)).length,1);
});
