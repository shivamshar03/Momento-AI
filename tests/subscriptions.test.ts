import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { subscriptionInput } from "../src/lib/subscriptions";
import { deviceSaveSubscription, deviceSubscriptions, deviceRemoveSubscription } from "../src/lib/client/device-subscriptions";
const input = { name: "Internet", amount_minor: 999, currency: "INR" as const, frequency: "monthly" as const, renewal_date: "2027-01-01", cancelled: false, notes: "" };
test("subscription data validates amounts, frequency, date and owner fields", () => {
  assert.equal(subscriptionInput.safeParse(input).success, true);
  for (const bad of [{ ...input, amount_minor: 0 }, { ...input, renewal_date: "2026-02-30" }, { ...input, frequency: "daily" }, { ...input, owner: crypto.randomUUID() }]) assert.equal(subscriptionInput.safeParse(bad).success, false);
});
test("device subscriptions persist, paginate, edit and delete", async () => {
  const first = await deviceSaveSubscription(input); for (let i = 0; i < 25; i++) await deviceSaveSubscription({ ...input, name: `Service ${i}` });
  assert.equal((await deviceSubscriptions(0)).items.length, 25); assert.equal((await deviceSubscriptions(0)).nextPage, 1); assert.equal((await deviceSubscriptions(1)).items.length, 1);
  const changed = await deviceSaveSubscription({ ...input, cancelled: true }, first.id); assert.equal(changed.created, first.created); assert.equal(changed.cancelled, true);
  await deviceRemoveSubscription(first.id); await assert.rejects(deviceRemoveSubscription(first.id)); await assert.rejects(deviceSaveSubscription(input, first.id));
});
