import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceTasks, deviceSubtasks, deviceSaveSubtask, deviceRemoveSubtask, deviceRemoveTask } from "../src/lib/client/device-tasks";
test("subtask upgrade preserves tasks and cascades parent deletion", async () => {
 const id = crypto.randomUUID(), now = new Date().toISOString();
 await new Promise<void>((resolve,reject) => { const request = indexedDB.open("memento-tasks-v1",1); request.onupgradeneeded = () => request.result.createObjectStore("tasks",{ keyPath:"id" }).add({ id,title:"Task",notes:"",status:"todo",priority:"medium",due_date:null,created:now,updated:now }); request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
 assert.equal((await deviceTasks(0)).items[0].id,id); const first = await deviceSaveSubtask(id,{ title:"Step",done:false }); assert.equal((await deviceSubtasks(id)).length,1); assert.equal((await deviceSaveSubtask(id,{ title:"Step",done:true },first.id)).done,true); await assert.rejects(deviceSaveSubtask(crypto.randomUUID(),{ title:"No",done:false })); await assert.rejects(deviceRemoveSubtask(crypto.randomUUID(),first.id)); await deviceRemoveTask(id); assert.equal((await deviceSubtasks(id)).length,0);
});
