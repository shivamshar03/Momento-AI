import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceSave, deviceRemove, deviceList } from "../src/lib/client/device";
import { deviceTransactions, deviceFinanceBudgets, deviceReceipt, deviceLinkReceipt, deviceUnlinkReceipt, deviceRemoveTransaction } from "../src/lib/client/device-finance";
test("receipt-link upgrade preserves finance data and handles missing device files", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const request = indexedDB.open("memento-finance-v1", 2); request.onupgradeneeded = () => { const db = request.result; db.createObjectStore("transactions", { keyPath: "id" }).add({ id, kind: "expense", description: "Lunch", amount_minor: 99, currency: "INR", category: "Food", transaction_date: "2026-12-04", notes: "", created: now, updated: now }); db.createObjectStore("budgets", { keyPath: ["month", "currency"] }).add({ month: "2026-12-01", currency: "INR", limit_minor: 1000, updated: now }); }; request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
  assert.equal((await deviceTransactions(0)).items[0].id, id); assert.equal((await deviceFinanceBudgets("2026-12"))[0].limit_minor, 1000); assert.equal(await deviceReceipt(id), null);
  const value = { title: "Receipt", kind: "File" as const, collection: "Personal" as const, content: "", url: "", due: null, done: false, pinned: false }, file = await deviceSave(value, undefined, new File(["receipt"], "receipt.txt", { type: "text/plain" }));
  await deviceLinkReceipt(id, file.id); assert.deepEqual(await deviceReceipt(id), { file_id: file.id }); await assert.rejects(deviceLinkReceipt(crypto.randomUUID(), file.id));
  await deviceRemove(file.id); assert.deepEqual(await deviceReceipt(id), { file_id: file.id }); await assert.rejects(deviceLinkReceipt(id, file.id)); await deviceUnlinkReceipt(id); assert.equal(await deviceReceipt(id), null);
  const another = await deviceSave(value, undefined, new File(["receipt"], "receipt.txt")); await deviceLinkReceipt(id, another.id); await deviceRemoveTransaction(id); assert.equal(await deviceReceipt(id), null); assert.ok((await deviceList()).some((item) => item.id === another.id)); assert.equal((await deviceTransactions(0)).items.length, 0);
});
