import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { subscriptionInput, subscriptionReminder, monthlyEstimates, renewalWindow, upcomingSubscriptions, subscriptionExpenseDraft, nextRenewalDate, type Subscription } from "../src/lib/subscriptions";
import { transactionInput } from "../src/lib/finance";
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

test("upcoming renewals use a 30-day calendar window, exclude cancelled entries and bound results", () => {
  assert.deepEqual(renewalWindow("2024-02-29"), { start: "2024-02-29", end: "2024-03-30" });
  const base: Subscription = { ...input, id: "x", created: "", updated: "" };
  const rows = Array.from({ length: 6 }, (_, i) => ({ ...base, id: String(i), renewal_date: "2024-03-01", notes: "private" }));
  const result = upcomingSubscriptions([...rows, { ...base, id: "cancelled", renewal_date: "2024-03-01", cancelled: true }, { ...base, id: "past", renewal_date: "2024-02-28" }, { ...base, id: "end", renewal_date: "2024-03-30" }], "2024-02-29");
  assert.equal(result.items.length, 5); assert.equal(result.more, true); assert.deepEqual(result.items.map((row) => row.id), ["0", "1", "2", "3", "4"]); assert.equal("notes" in result.items[0], false);
  assert.throws(() => renewalWindow("0000-01-01"));
});

test("subscription expense is a valid unsaved draft and cancelled records produce none", () => {
  const draft = subscriptionExpenseDraft(input); assert.ok(draft); assert.equal(transactionInput.safeParse(draft).success, true);
  assert.equal(draft.amount_minor, input.amount_minor); assert.equal(draft.currency, "INR"); assert.equal(draft.transaction_date, input.renewal_date); assert.equal(draft.kind, "expense");
  assert.equal(subscriptionExpenseDraft({ ...input, cancelled: true }), null); assert.equal(subscriptionExpenseDraft({ ...input, name: " " }), null);
});

test("next renewal is a reviewable date with explicit month-end and leap-year handling", () => {
  assert.equal(nextRenewalDate({ ...input, renewal_date: "2024-01-31" }), "2024-02-29");
  assert.equal(nextRenewalDate({ ...input, renewal_date: "2025-01-31" }), "2025-02-28");
  assert.equal(nextRenewalDate({ ...input, frequency: "yearly", renewal_date: "2024-02-29" }), "2025-02-28");
  assert.equal(nextRenewalDate({ ...input, frequency: "weekly", renewal_date: "2026-12-29" }), "2027-01-05");
  assert.equal(nextRenewalDate({ ...input, cancelled: true }), null); assert.equal(nextRenewalDate({ ...input, renewal_date: "9999-12-31" }), null);
});
