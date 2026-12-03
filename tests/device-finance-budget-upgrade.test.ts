import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceTransactions, deviceFinanceBudgets, deviceSaveBudget, deviceRemoveBudget } from "../src/lib/client/device-finance";
test("device finance version 1 upgrades without losing transactions", async () => {
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await new Promise<void>((resolve, reject) => { const request = indexedDB.open("memento-finance-v1", 1); request.onupgradeneeded = () => request.result.createObjectStore("transactions", { keyPath: "id" }).add({ id, kind: "expense", description: "Lunch", amount_minor: 99, currency: "INR", category: "Food", transaction_date: "2026-12-04", notes: "", created: now, updated: now }); request.onerror = () => reject(request.error); request.onsuccess = () => { request.result.close(); resolve(); }; });
  assert.equal((await deviceTransactions(0)).items[0].id, id); assert.deepEqual(await deviceFinanceBudgets("2026-12"), []);
  await deviceSaveBudget("2026-12", { currency: "INR", limit_minor: 100 }); await deviceSaveBudget("2026-12", { currency: "INR", limit_minor: 200 });
  assert.equal((await deviceFinanceBudgets("2026-12"))[0].limit_minor, 200); assert.deepEqual(await deviceFinanceBudgets("2027-01"), []);
  await deviceRemoveBudget("2026-12", "INR"); assert.deepEqual(await deviceFinanceBudgets("2026-12"), []); assert.equal((await deviceTransactions(0)).items.length, 1);
});
