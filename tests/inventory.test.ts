import { test } from "node:test";
import assert from "node:assert/strict";
import { inventoryInput, parseRupees, formatRupees } from "../src/lib/inventory";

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
