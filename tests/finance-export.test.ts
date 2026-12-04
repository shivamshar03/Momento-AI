import { test } from "node:test";
import assert from "node:assert/strict";
import { transactionCsv } from "../src/lib/finance-export";
import type { FinanceTransaction } from "../src/lib/finance";

test("transaction CSV quotes fields and protects spreadsheet formulas", () => {
  const row: FinanceTransaction = { id: "ignored", kind: "expense", description: '=HYPERLINK("https://example.test")', category: "Food, café", amount_minor: 1234, currency: "INR", transaction_date: "2026-12-01", notes: "line one\nline two", created: "", updated: "" };
  const csv = transactionCsv([row]);
  assert.equal(csv, '\uFEFF"Date","Type","Description","Category","Amount","Currency","Notes"\r\n"2026-12-01","expense","\'=HYPERLINK(""https://example.test"")","Food, café","12.34","INR","line one\nline two"\r\n');
  for (const value of ["+cmd", " -2+3", "@x", "\tcmd", "\ncmd", "\r=x"]) assert.ok(transactionCsv([{ ...row, notes: value }]).includes(`"'${value}"`));
  assert.ok(transactionCsv([]).includes('"Date"'));
});
