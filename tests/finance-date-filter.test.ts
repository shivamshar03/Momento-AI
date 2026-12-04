import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { transactionFilters } from "../src/lib/finance";
import { deviceSaveTransaction, deviceTransactions } from "../src/lib/client/device-finance";

test("transaction date filters validate inclusive calendar ranges", () => {
  assert.ok(transactionFilters.safeParse({ from: "2024-02-29", to: "2024-02-29", kind: "expense" }).success);
  for (const filters of [{ from: "2026-02-29" }, { to: "0000-01-01" }, { from: "2026-02-02", to: "2026-02-01" }, { from: "2026-1-01" }]) assert.equal(transactionFilters.safeParse(filters).success, false);
});

test("device date filters apply before pagination and combine with currency and type", async () => {
  const base = { kind: "expense" as const, description: "Test", amount_minor: 100, currency: "INR" as const, category: "Food", transaction_date: "2026-12-01", notes: "" };
  await deviceSaveTransaction({ ...base, transaction_date: "2026-11-30" });
  for (let i = 0; i < 26; i++) await deviceSaveTransaction({ ...base, transaction_date: i % 2 ? "2026-12-01" : "2026-12-31" });
  await deviceSaveTransaction({ ...base, transaction_date: "2027-01-01" });
  await deviceSaveTransaction({ ...base, kind: "income", transaction_date: "2026-12-15" });
  const filters = { kind: "expense" as const, currency: "INR" as const, from: "2026-12-01", to: "2026-12-31" };
  const first = await deviceTransactions(0, filters), second = await deviceTransactions(1, filters);
  assert.equal(first.items.length, 25); assert.equal(first.nextPage, 1); assert.equal(second.items.length, 1); assert.equal(second.nextPage, null);
  assert.equal((await deviceTransactions(0, { from: "2027-01-01" })).items.length, 1);
  assert.equal((await deviceTransactions(0, { to: "2026-11-30" })).items.length, 1);
  assert.equal((await deviceTransactions(0, { from: "2026-12-31", to: "2026-12-31" })).items.length, 13);
  await assert.rejects(deviceTransactions(0, { from: "2027-01-01", to: "2026-12-31" }));
});
