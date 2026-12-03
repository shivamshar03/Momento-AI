import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { subscriptionInput, subscriptionReminder, monthlyEstimates, type Subscription } from "../src/lib/subscriptions";
import { deviceSaveSubscription, deviceSubscriptions, deviceRemoveSubscription } from "../src/lib/client/device-subscriptions";
const input = { name: "Internet", amount_minor: 999, currency: "INR" as const, frequency: "monthly" as const, renewal_date: "2027-01-01", cancelled: false, notes: "" };
test("subscription data validates amounts, frequency, date and owner fields", () => {
  assert.equal(subscriptionInput.safeParse(input).success, true);
  for (const bad of [{ ...input, amount_minor: 0 }, { ...input, renewal_date: "2026-02-30" }, { ...input, renewal_date: "0000-01-01" }, { ...input, frequency: "daily" }, { ...input, owner: crypto.randomUUID() }]) assert.equal(subscriptionInput.safeParse(bad).success, false);
});
test("device subscriptions persist, paginate, edit and delete", async () => {
  const first = await deviceSaveSubscription(input); for (let i = 0; i < 25; i++) await deviceSaveSubscription({ ...input, name: `Service ${i}` });
  assert.equal((await deviceSubscriptions(0)).items.length, 25); assert.equal((await deviceSubscriptions(0)).nextPage, 1); assert.equal((await deviceSubscriptions(1)).items.length, 1);
  const changed = await deviceSaveSubscription({ ...input, cancelled: true }, first.id); assert.equal(changed.created, first.created); assert.equal(changed.cancelled, true);
  await deviceRemoveSubscription(first.id); await assert.rejects(deviceRemoveSubscription(first.id)); await assert.rejects(deviceSaveSubscription(input, first.id));
});

test("renewal reminders are reviewed one-time drafts only for active future subscriptions", () => {
  const now = new Date(2026, 11, 1, 10), draft = subscriptionReminder(input, now); assert.ok(draft);
  assert.equal(draft.title, "Renewal: Internet"); assert.equal(new Date(draft.due).getHours(), 9); assert.equal(draft.kind, "Reminder");
  assert.equal(subscriptionReminder({ ...input, cancelled: true }, now), null); assert.equal(subscriptionReminder({ ...input, renewal_date: "2026-02-30" }, now), null); assert.equal(subscriptionReminder({ ...input, renewal_date: "2026-01-01" }, now), null);
});

test("monthly estimates annualize and round once per currency without combining or including cancelled records", () => {
  const base: Subscription = { ...input, id: "1", created: "", updated: "" };
  const rows = [base, { ...base, currency: "USD" as const, frequency: "weekly" as const, amount_minor: 100 }, { ...base, currency: "USD" as const, frequency: "yearly" as const, amount_minor: 6 }, { ...base, currency: "USD" as const, amount_minor: 900, cancelled: true }];
  assert.equal(monthlyEstimates([{ ...base, frequency: "yearly", amount_minor: 6 }])[0].monthly_minor, "1");
  assert.deepEqual(monthlyEstimates(rows), [{ currency: "INR", monthly_minor: "999", subscription_count: 1 }, { currency: "USD", monthly_minor: "434", subscription_count: 2 }]);
});
