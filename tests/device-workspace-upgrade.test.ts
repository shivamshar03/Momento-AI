import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceList, deviceFile, deviceSave, deviceRemove, deviceInventory, deviceSaveInventory, deviceRemoveInventory, deviceInventoryHistory } from "../src/lib/client/device";

test("device inventory upgrade preserves old records and files and deletes details with the item", async () => {
  const id = crypto.randomUUID(), fileId = crypto.randomUUID(), now = new Date().toISOString();
  const base = { collection: "Personal" as const, content: "Old details", url: "", due: null, done: false, pinned: false, created: now, updated: now };
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("memento-workspace-v1", 1);
    request.onupgradeneeded = () => { const db = request.result, memories = db.createObjectStore("memories", { keyPath: "id" }); const files = db.createObjectStore("files"); memories.add({ ...base, id, title: "Watch", kind: "Item", filename: null }); memories.add({ ...base, id: fileId, title: "Bill", kind: "File", filename: "bill.txt" }); files.put(new Blob(["bill"]), fileId); };
    request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); };
  });
  assert.equal((await deviceList()).length, 2);
  assert.equal(await (await deviceFile(fileId))?.text(), "bill");
  const input = { location: "Desk", purchase_date: null, price_paise: 12345, serial_number: "S1", warranty_until: null };
  await deviceSaveInventory(id, input); assert.equal((await deviceInventory(id)).location, "Desk");
  await deviceSaveInventory(id, { ...input, location: "Shelf" });
  const history = await deviceInventoryHistory(id);
  assert.equal(history.length, 2);
  assert.ok(history.some((entry) => entry.old_location === "Desk" && entry.new_location === "Shelf"));
  await assert.rejects(deviceSave({ ...base, title: "Watch", kind: "Note" }, id));
  await assert.rejects(deviceSaveInventory(fileId, input));
  await deviceRemoveInventory(id);
  assert.equal((await deviceInventory(id)).persisted, false);
  assert.equal((await deviceInventoryHistory(id)).length, 0);
  await deviceSave({ ...base, title: "Watch", kind: "Note" }, id);
  await deviceSave({ ...base, title: "Watch", kind: "Item" }, id);
  await deviceSaveInventory(id, input);
  await deviceRemove(id); await assert.rejects(deviceInventory(id));
  const count = await new Promise<number>((resolve, reject) => { const request = indexedDB.open("memento-workspace-v1", 5); request.onerror = () => reject(request.error); request.onsuccess = () => { const db = request.result, query = db.transaction("inventory").objectStore("inventory").count(); query.onsuccess = () => { resolve(query.result); db.close(); }; query.onerror = () => reject(query.error); }; });
  assert.equal(count, 0);
});
