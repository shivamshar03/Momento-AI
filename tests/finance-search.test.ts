import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { transactionQuery } from "../src/lib/finance";
import { deviceSaveTransaction, deviceTransactions } from "../src/lib/client/device-finance";

test("finance text search treats wildcard characters literally and combines filters before pagination", async () => {
  assert.equal(transactionQuery.parse("  Lunch  "), "Lunch"); assert.equal(transactionQuery.safeParse("x".repeat(121)).success, false);
  const input = { kind: "expense" as const, description: "Lunch", amount_minor: 100, currency: "INR" as const, category: "Food", transaction_date: "2026-12-01", notes: "Discount 50%" };
  for (let i = 0; i < 26; i++) await deviceSaveTransaction(input);
  await deviceSaveTransaction({ ...input, kind: "income", notes: "Other" });
  assert.equal((await deviceTransactions(0, { kind: "expense", from: "2026-12-01", to: "2026-12-01" }, "50%")).items.length, 25);
  assert.equal((await deviceTransactions(1, { kind: "expense" }, "50%")).items.length, 1);
  assert.equal((await deviceTransactions(0, {}, "50_")).items.length, 0);
  assert.equal((await deviceTransactions(0, { kind: "income" }, "FOOD")).items.length, 1);
  assert.equal((await deviceTransactions(0, { from: "2026-12-02" }, "lunch")).items.length, 0);
});
