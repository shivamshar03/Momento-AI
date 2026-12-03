import { test } from "node:test";
import assert from "node:assert/strict";
import { inventoryInput, parseRupees, formatRupees, warrantyReminder } from "../src/lib/inventory";

test("inventory validates dates and exact INR amounts", () => {
  assert.equal(parseRupees("2500.05"), 250005);
  assert.equal(parseRupees("0.5"), 50);
  assert.equal(parseRupees(""), null);
  assert.equal(formatRupees(250005), "2500.05");
  assert.throws(() => parseRupees("-1")); assert.throws(() => parseRupees("1.234")); assert.throws(() => parseRupees("1e4"));
  const item = { location: "Drawer", purchase_date: "2026-12-01", price_paise: 250005, serial_number: "", warranty_until: "2027-12-01" };
  assert.equal(inventoryInput.safeParse(item).success, true);
  assert.equal(inventoryInput.safeParse({ ...item, purchase_date: "2026-02-30" }).success, false);
  assert.equal(inventoryInput.safeParse({ ...item, price_paise: -1 }).success, false);
});

test("warranty reminder is a reviewed one-time draft at local expiry time", () => {
  const item = { title: "Watch", collection: "Personal" as const };
  const now = new Date(2026, 11, 1, 10);
  const draft = warrantyReminder(item, "2027-02-28", now);
  assert.ok(draft); assert.equal(draft.title, "Warranty expires: Watch");
  const due = new Date(draft.due); assert.equal(due.getFullYear(), 2027); assert.equal(due.getMonth(), 1); assert.equal(due.getDate(), 28); assert.equal(due.getHours(), 9);
  assert.equal(warrantyReminder(item, "2026-02-30", now), null); assert.equal(warrantyReminder(item, "2026-01-01", now), null); assert.equal(warrantyReminder(item, null, now), null);
});
