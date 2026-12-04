import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceSave, deviceSaveInventory, deviceRemove, deviceUpcomingWarranties } from "../src/lib/client/device";
test("upcoming warranties use a bounded calendar window and current item titles", async () => {
  const input = { title: "Watch", kind: "Item" as const, collection: "Personal" as const, content: "", url: "", due: null, done: false, pinned: false };
  const detail = { location: "", purchase_date: null, price_paise: null, serial_number: "", warranty_until: "2026-12-01" };
  const first = await deviceSave(input); await deviceSaveInventory(first.id, detail);
  for (let i = 0; i < 5; i++) { const item = await deviceSave({ ...input, title: `Item ${i}` }); await deviceSaveInventory(item.id, { ...detail, warranty_until: "2026-12-30" }); }
  const outside = await deviceSave({ ...input, title: "Outside" }); await deviceSaveInventory(outside.id, { ...detail, warranty_until: "2026-12-31" });
  const result = await deviceUpcomingWarranties("2026-12-01"); assert.equal(result.items.length, 5); assert.equal(result.more, true); assert.equal(result.items[0].memory_id, first.id);
  await deviceSave({ ...input, title: "Updated watch" }, first.id); assert.equal((await deviceUpcomingWarranties("2026-12-01")).items[0].title, "Updated watch");
  assert.equal((await deviceUpcomingWarranties("2026-12-31")).items[0].memory_id, outside.id); await deviceRemove(first.id); assert.equal((await deviceUpcomingWarranties("2026-12-01")).more, false);
  await assert.rejects(deviceUpcomingWarranties("2026-02-30"));
});
