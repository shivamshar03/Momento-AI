import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceSave, deviceSaveInventory, deviceSaveLoan, deviceDueLoans } from "../src/lib/client/device";
test("due loan overview includes overdue and upcoming, excluding returned and undated records", async () => {
  const memory = await deviceSave({ title: "Camera", kind: "Item", collection: "Personal", content: "", url: "", due: null, done: false, pinned: false });
  await deviceSaveInventory(memory.id, { location: "", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null });
  const base = { direction: "lent" as const, person: "Asha", loan_date: "2026-11-01", due_date: "2026-11-30", returned: false, notes: "" };
  const overdue = await deviceSaveLoan(memory.id, base); await deviceSaveLoan(memory.id, { ...base, direction: "borrowed", due_date: "2026-12-30" });
  await deviceSaveLoan(memory.id, { ...base, due_date: "2026-12-31" }); await deviceSaveLoan(memory.id, { ...base, due_date: null }); await deviceSaveLoan(memory.id, { ...base, returned: true });
  let result = await deviceDueLoans("2026-12-01"); assert.equal(result.items.length, 2); assert.equal(result.items[0].id, overdue.id); assert.equal(result.items[1].direction, "borrowed"); assert.equal(result.more, false);
  for (let i = 0; i < 4; i++) await deviceSaveLoan(memory.id, { ...base, person: `Person ${i}` }); result = await deviceDueLoans("2026-12-01"); assert.equal(result.items.length, 5); assert.equal(result.more, true);
  await assert.rejects(deviceDueLoans("0000-01-01"));
});
