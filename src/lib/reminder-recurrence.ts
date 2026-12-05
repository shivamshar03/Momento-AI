import { z } from "zod";
export const recurrenceFrequency = z.enum(["daily", "weekly"]);
export type RecurrenceFrequency = z.infer<typeof recurrenceFrequency>;
export type ReminderRecurrence = { frequency: RecurrenceFrequency; scheduled_due: string };
/** Fixed elapsed intervals: advance to the first future occurrence, skipping missed ones. */
export function nextRecurringDue(anchor: string, frequency: RecurrenceFrequency, now = Date.now()) {
  const initial = Date.parse(anchor), interval = recurrenceFrequency.parse(frequency) === "daily" ? 86400000 : 604800000;
  if (!Number.isFinite(initial) || !Number.isFinite(now)) throw new Error("Invalid recurring reminder time.");
  const steps = Math.floor(Math.max(0, now - initial) / interval) + 1, next = new Date(initial + steps * interval);
  if (!Number.isFinite(next.valueOf()) || next.getUTCFullYear() > 9999) throw new Error("The next occurrence is outside the supported range.");
  return next.toISOString();
}
