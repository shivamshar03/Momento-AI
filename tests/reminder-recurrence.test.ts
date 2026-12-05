import { test } from "node:test";
import assert from "node:assert/strict";
import { nextRecurringDue } from "../src/lib/reminder-recurrence";
test("recurrence skips missed fixed-interval occurrences and uses its original anchor", () => {
  const anchor = "2026-12-01T09:00:00.000Z";
  assert.equal(nextRecurringDue(anchor, "daily", Date.parse("2026-12-01T09:10:00.000Z")), "2026-12-02T09:00:00.000Z");
  assert.equal(nextRecurringDue(anchor, "daily", Date.parse("2026-12-05T10:00:00.000Z")), "2026-12-06T09:00:00.000Z");
  assert.equal(nextRecurringDue(anchor, "weekly", Date.parse("2026-12-01T08:00:00.000Z")), "2026-12-08T09:00:00.000Z");
  assert.throws(() => nextRecurringDue("invalid", "daily"));
});
