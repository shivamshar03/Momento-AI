import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { devicePeople, deviceRemovePerson, deviceSaveInteraction, deviceInteractions } from "../src/lib/client/device-people";

test("device people upgrade preserves existing records and cascades interactions atomically", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("memento-people-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("people", { keyPath: "id" }).add({ id, name: "Existing", relationship: "", email: "", phone: "", birthday: null, notes: "", created: now, updated: now });
    request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); };
  });
  const existing = (await devicePeople("Existing", 0)).items[0];
  assert.equal(existing.id, id);
  assert.equal(existing.occupation, "");
  assert.equal(existing.anniversary, null);
  const interaction = await deviceSaveInteraction(id, { kind: "Meeting", notes: "Discussed project", occurred_at: now });
  assert.equal((await deviceInteractions(id))[0].id, interaction.id);
  await deviceRemovePerson(id);
  await assert.rejects(deviceInteractions(id));
  const remaining = await new Promise<number>((resolve, reject) => {
    const request = indexedDB.open("memento-people-v1", 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { const db = request.result, count = db.transaction("interactions").objectStore("interactions").count(); count.onsuccess = () => { resolve(count.result); db.close(); }; count.onerror = () => reject(count.error); };
  });
  assert.equal(remaining, 0);
});
