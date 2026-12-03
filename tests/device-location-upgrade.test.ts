import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceList, deviceInventory, deviceInventoryHistory, deviceLocations, deviceCreateLocation, deviceRenameLocation, deviceRemoveLocation } from "../src/lib/client/device";

test("version 3 device workspace upgrades without changing items or their history", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const request = indexedDB.open("memento-workspace-v1", 3); request.onupgradeneeded = () => { const db = request.result; db.createObjectStore("memories", { keyPath: "id" }).add({ id, title: "Watch", kind: "Item", collection: "Personal", content: "", url: "", due: null, done: false, pinned: false, created: now, updated: now, filename: null }); db.createObjectStore("files"); db.createObjectStore("inventory", { keyPath: "memory_id" }).add({ memory_id: id, location: "Home / Desk", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, updated: now }); const history = db.createObjectStore("inventory_history", { keyPath: "id" }); history.createIndex("memory", "memory_id"); history.add({ id: crypto.randomUUID(), memory_id: id, old_location: "", new_location: "Home / Desk", changed_at: now }); }; request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
  assert.equal((await deviceList()).length, 1); assert.equal((await deviceInventoryHistory(id)).length, 1); assert.deepEqual(await deviceLocations(), []);
  const root = await deviceCreateLocation({ name: "Home", parent_id: null }), child = await deviceCreateLocation({ name: "Desk", parent_id: root.id });
  await assert.rejects(deviceRemoveLocation(root.id)); await assert.rejects(deviceCreateLocation({ name: "Invalid", parent_id: crypto.randomUUID() }));
  await deviceRenameLocation(root.id, "Office"); assert.equal((await deviceInventory(id)).location, "Home / Desk");
  await deviceRemoveLocation(child.id); await deviceRemoveLocation(root.id); assert.equal((await deviceLocations()).length, 0);
});
