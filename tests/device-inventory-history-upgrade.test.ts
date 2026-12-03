import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceInventory, deviceInventoryHistory, deviceSaveInventory, deviceRemove } from "../src/lib/client/device";

test("location-history upgrade preserves existing inventory without inventing past moves", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("memento-workspace-v1", 2);
    request.onupgradeneeded = () => { const db = request.result; db.createObjectStore("memories", { keyPath: "id" }).add({ id, title: "Watch", kind: "Item", collection: "Personal", content: "Old note", url: "", due: null, done: false, pinned: false, filename: null, created: now, updated: now }); db.createObjectStore("files"); db.createObjectStore("inventory", { keyPath: "memory_id" }).add({ memory_id: id, location: "Desk", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, updated: now }); };
    request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); };
  });
  assert.equal((await deviceInventory(id)).location, "Desk");
  assert.equal((await deviceInventoryHistory(id)).length, 0);
  await deviceSaveInventory(id, { location: "Shelf", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null });
  const history = await deviceInventoryHistory(id);
  assert.equal(history.length, 1); assert.equal(history[0].old_location, "Desk"); assert.equal(history[0].new_location, "Shelf");
  await deviceRemove(id);
});
