import { z } from "zod";
import { calendarDate } from "./calendar-date";
import { currencies } from "./finance";
import { futureDateAtNine } from "./inventory";
export const subscriptionInput = z.object({ name: z.string().trim().min(1).max(150), amount_minor: z.number().int().min(1).max(999999999999), currency: z.enum(currencies), frequency: z.enum(["weekly", "monthly", "yearly"]), renewal_date: calendarDate, cancelled: z.boolean(), notes: z.string().trim().max(2000) }).strict();
export type SubscriptionInput = z.infer<typeof subscriptionInput>;
export type Subscription = SubscriptionInput & { id: string; created: string; updated: string };

/** Prepare a one-time reminder; saving remains an explicit user action. */
export function subscriptionReminder(subscription: Pick<Subscription, "name" | "renewal_date" | "cancelled">, now = new Date()) {
  const due = futureDateAtNine(subscription.renewal_date, now);
  if (!due || subscription.cancelled || !subscription.name.trim()) return null;
  return { title: `Renewal: ${subscription.name.trim()}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time subscription renewal reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
}
