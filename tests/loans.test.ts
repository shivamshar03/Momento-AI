import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { loanInput, loanReminder } from "../src/lib/loans";
import { deviceLoans, deviceSaveLoan, deviceRemoveLoan, deviceInventory, deviceRemoveInventory } from "../src/lib/client/device";

test("lending validation and device upgrade preserve item details and cascade records", async () => {
  const input = { direction: "lent" as const, person: "Asha", loan_date: "2026-12-01", due_date: "2026-12-20", returned: false, notes: "" };
  assert.equal(loanInput.safeParse({ ...input, person: " " }).success, false); assert.equal(loanInput.safeParse({ ...input, due_date: "2026-11-30" }).success, false);
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const request = indexedDB.open("memento-workspace-v1", 4); request.onupgradeneeded = () => { const db = request.result; db.createObjectStore("memories", { keyPath: "id" }).add({ id, title: "Watch", kind: "Item", collection: "Personal", content: "", url: "", due: null, done: false, pinned: false, created: now, updated: now, filename: null }); db.createObjectStore("files"); db.createObjectStore("inventory", { keyPath: "memory_id" }).add({ memory_id: id, location: "Desk", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, updated: now }); db.createObjectStore("inventory_history", { keyPath: "id" }).createIndex("memory", "memory_id"); db.createObjectStore("locations", { keyPath: "id" }).createIndex("parent", "parent_id"); }; request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
  assert.equal((await deviceInventory(id)).location, "Desk"); assert.deepEqual(await deviceLoans(id), []);
  const loan = await deviceSaveLoan(id, input); assert.equal((await deviceLoans(id)).length, 1);
  await assert.rejects(deviceSaveLoan(crypto.randomUUID(), input)); await assert.rejects(deviceRemoveLoan(crypto.randomUUID(), loan.id));
  assert.equal((await deviceSaveLoan(id, { ...input, returned: true }, loan.id)).returned, true);
  await deviceRemoveInventory(id); assert.equal((await deviceLoans(id)).length, 0);
});

test("outstanding lending reminders are reviewed drafts and reject past or returned loans", () => {
  const item = { title: "Watch", collection: "Personal" as const }, loan = { direction: "lent" as const, person: "Asha", due_date: "2027-01-10", returned: false }, now = new Date(2026, 11, 1);
  const draft = loanReminder(item, loan, now); assert.ok(draft); assert.equal(draft.title, "Follow up on Watch"); assert.equal(new Date(draft.due).getHours(), 9); assert.match(draft.content, /Asha/);
  assert.equal(loanReminder(item, { ...loan, returned: true }, now), null); assert.equal(loanReminder(item, { ...loan, due_date: "2026-01-01" }, now), null);
  assert.equal(loanReminder(item, { ...loan, direction: "borrowed" }, now)?.title, "Return Watch");
});
