import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { transactionInput, parseAmount, formatAmount } from "../src/lib/finance";
import { deviceSaveTransaction, deviceTransactions, deviceRemoveTransaction } from "../src/lib/client/device-finance";

test("amounts and transactions validate exact currency values", () => {
  assert.equal(parseAmount("2500.05"), 250005); assert.equal(parseAmount("0.1"), 10); assert.equal(formatAmount(250005), "2500.05");
  for (const value of ["0", "-1", "1.001", "1e3", "10000000000"]) assert.throws(() => parseAmount(value));
  const input = { kind: "expense", description: "Lunch", amount_minor: 1234, currency: "INR", category: "Food", transaction_date: "2026-12-01", notes: "" };
  assert.equal(transactionInput.safeParse(input).success, true); assert.equal(transactionInput.safeParse({ ...input, currency: "JPY" }).success, false); assert.equal(transactionInput.safeParse({ ...input, transaction_date: "2026-02-30" }).success, false); assert.equal(transactionInput.safeParse({ ...input, owner: crypto.randomUUID() }).success, false);
});

test("device finance persists, paginates, edits and deletes without mixing stores", async () => {
  const input = { kind: "expense" as const, description: "Lunch", amount_minor: 1234, currency: "INR" as const, category: "Food", transaction_date: "2026-12-01", notes: "" };
  const first = await deviceSaveTransaction(input); for (let i = 0; i < 25; i++) await deviceSaveTransaction({ ...input, description: `Item ${i}` });
  assert.equal((await deviceTransactions(0)).items.length, 25); assert.equal((await deviceTransactions(0)).nextPage, 1); assert.equal((await deviceTransactions(1)).items.length, 1);
  const changed = await deviceSaveTransaction({ ...input, description: "Refund", kind: "income", currency: "USD" }, first.id); assert.equal(changed.created, first.created); assert.equal(changed.kind, "income");
  await deviceRemoveTransaction(first.id); await assert.rejects(deviceRemoveTransaction(first.id)); await assert.rejects(deviceSaveTransaction(input, first.id));
  assert.equal((await deviceTransactions(0)).nextPage, null);
});
