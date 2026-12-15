import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { transactionInput, transactionFilters, parseAmount, formatAmount, monthBounds, formatMinorTotal, summarizeTransactions, summarizeCategories, budgetInput, budgetDifference, categoryShares, trendWindow, expenseTrend, trendBars } from "../src/lib/finance";
import { deviceSaveTransaction, deviceTransactions, deviceFinanceSummary, deviceRemoveTransaction } from "../src/lib/client/device-finance";

test("amounts and transactions validate exact currency values", () => {
  assert.equal(parseAmount("2500.05"), 250005); assert.equal(parseAmount("0.1"), 10); assert.equal(formatAmount(250005), "2500.05");
  for (const value of ["0", "-1", "1.001", "1e3", "10000000000"]) assert.throws(() => parseAmount(value));
  const input = { kind: "expense", description: "Lunch", amount_minor: 1234, currency: "INR", category: "Food", transaction_date: "2026-12-01", notes: "" };
  assert.equal(transactionInput.safeParse(input).success, true); assert.equal(transactionInput.safeParse({ ...input, currency: "JPY" }).success, false); assert.equal(transactionInput.safeParse({ ...input, transaction_date: "2026-02-30" }).success, false); assert.equal(transactionInput.safeParse({ ...input, transaction_date: "0000-01-01" }).success, false); assert.equal(transactionInput.safeParse({ ...input, owner: crypto.randomUUID() }).success, false);
});

test("device finance persists, paginates, edits and deletes without mixing stores", async () => {
  const input = { kind: "expense" as const, description: "Lunch", amount_minor: 1234, currency: "INR" as const, category: "Food", transaction_date: "2026-12-01", notes: "" };
  const first = await deviceSaveTransaction(input); for (let i = 0; i < 25; i++) await deviceSaveTransaction({ ...input, description: `Item ${i}` });
  assert.equal((await deviceTransactions(0)).items.length, 25); assert.equal((await deviceTransactions(0)).nextPage, 1); assert.equal((await deviceTransactions(1)).items.length, 1);
  const changed = await deviceSaveTransaction({ ...input, description: "Refund", kind: "income", currency: "USD" }, first.id); assert.equal(changed.created, first.created); assert.equal(changed.kind, "income");
  assert.deepEqual(await deviceFinanceSummary("2026-12"), [{ currency: "INR", kind: "expense", total_minor: "30850" }, { currency: "USD", kind: "income", total_minor: "1234" }]);
  assert.equal((await deviceTransactions(0, { kind: "income" })).items.length, 1);
  assert.equal((await deviceTransactions(0, { kind: "income", currency: "INR" })).items.length, 0);
  assert.equal((await deviceTransactions(0, { currency: "USD" })).items.length, 1);
  assert.equal(transactionFilters.safeParse({ kind: "other" }).success, false);
  await deviceRemoveTransaction(first.id); await assert.rejects(deviceRemoveTransaction(first.id)); await assert.rejects(deviceSaveTransaction(input, first.id));
  assert.equal((await deviceTransactions(0)).nextPage, null);
});

test("monthly summary respects calendar boundaries and never combines currencies", () => {
  assert.deepEqual(monthBounds("2024-02"), { start: "2024-02-01", end: "2024-03-01" }); assert.deepEqual(monthBounds("2026-12"), { start: "2026-12-01", end: "2027-01-01" });
  for (const month of ["2026-13", "0000-01", "9999-12", "2026-1"]) assert.throws(() => monthBounds(month));
  const base = { id: "1", kind: "expense" as const, description: "Item", amount_minor: 1234, currency: "INR" as const, category: "Food", transaction_date: "2026-12-31", notes: "", created: "", updated: "" };
  assert.deepEqual(summarizeTransactions([base, { ...base, amount_minor: 66 }, { ...base, currency: "USD" }, { ...base, transaction_date: "2027-01-01" }], "2026-12"), [{ currency: "INR", kind: "expense", total_minor: "1300" }, { currency: "USD", kind: "expense", total_minor: "1234" }]);
  assert.equal(formatMinorTotal("900719925474099312"), "9007199254740993.12");
});

test("category summary bounds results while preserving exact totals and currency separation", () => {
  const base = { id: "1", kind: "expense" as const, description: "Item", amount_minor: 1, currency: "INR" as const, category: "", transaction_date: "2026-12-01", notes: "", created: "", updated: "" };
  const rows = Array.from({ length: 22 }, (_, i) => ({ ...base, category: `Category ${i + 1}`, amount_minor: i + 1 }));
  rows.push({ ...base, category: "Other categories", amount_minor: 100 });
  const result = summarizeCategories(rows, "2026-12");
  assert.equal(result.length, 21); assert.equal(result.find((item) => item.is_other)?.total_minor, "6");
  assert.ok(result.some((item) => item.category === "Other categories" && !item.is_other));
  assert.equal(result.reduce((sum, row) => sum + Number(row.total_minor), 0), 353);
});

test("budgets compare exact totals without mixing currencies or losing large values", () => {
  assert.equal(budgetInput.safeParse({ currency: "INR", limit_minor: 100 }).success, true); assert.equal(budgetInput.safeParse({ currency: "INR", limit_minor: 0 }).success, false);
  assert.deepEqual(budgetDifference(100, "99"), { exceeded: false, amount: "1" }); assert.deepEqual(budgetDifference(100, "900719925474099312"), { exceeded: true, amount: "900719925474099212" }); assert.throws(() => budgetDifference(100, "-1"));
});

test("category chart percentages stay separate by currency and use exact large integer totals", () => {
  const rows = [{ currency: "INR" as const, category: "Food", total_minor: "900719925474099300", is_other: false }, { currency: "INR" as const, category: "Travel", total_minor: "300239975158033100", is_other: false }, { currency: "USD" as const, category: "Food", total_minor: "99", is_other: false }];
  assert.deepEqual(categoryShares(rows).map((row) => row.percent), [75, 25, 100]);
  assert.throws(() => categoryShares([{ ...rows[0], total_minor: "-1" }]));
});

test("six-month expense trends use calendar boundaries and separate currencies", () => {
  assert.deepEqual(trendWindow("2027-01"), { start: "2026-08-01", end: "2027-02-01" });
  assert.deepEqual(trendWindow("2024-02"), { start: "2023-09-01", end: "2024-03-01" }); assert.throws(() => trendWindow("0001-01"));
  const base = { id: "1", kind: "expense" as const, description: "Item", amount_minor: 100, currency: "INR" as const, category: "Food", transaction_date: "2026-08-01", notes: "", created: "", updated: "" };
  const rows = [base, { ...base, transaction_date: "2027-01-31", amount_minor: 300 }, { ...base, transaction_date: "2026-07-31" }, { ...base, transaction_date: "2027-02-01" }, { ...base, kind: "income" as const }, { ...base, currency: "USD" as const }];
  const trend = expenseTrend(rows, "2027-01"); assert.deepEqual(trend, [{ month: "2026-08", currency: "INR", total_minor: "100" }, { month: "2026-08", currency: "USD", total_minor: "100" }, { month: "2027-01", currency: "INR", total_minor: "300" }]);
  assert.deepEqual(trendBars(trend).map((row) => row.percent), [33, 100, 100]);
});
