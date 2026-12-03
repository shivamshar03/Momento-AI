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

export type SubscriptionEstimate = { currency: Subscription["currency"]; monthly_minor: string; subscription_count: number };
/** Annualize then divide by 12 once, rounding half up to a minor unit. */
export function monthlyEstimates(subscriptions: Subscription[]): SubscriptionEstimate[] {
  const totals = new Map<Subscription["currency"], { annual: bigint; count: number }>();
  for (const item of subscriptions) {
    if (item.cancelled) continue;
    const previous = totals.get(item.currency) || { annual: BigInt(0), count: 0 }, multiplier = item.frequency === "weekly" ? 52 : item.frequency === "monthly" ? 12 : 1;
    totals.set(item.currency, { annual: previous.annual + BigInt(item.amount_minor) * BigInt(multiplier), count: previous.count + 1 });
  }
  return Array.from(totals.entries()).map(([currency, value]) => ({ currency, monthly_minor: ((value.annual + BigInt(6)) / BigInt(12)).toString(), subscription_count: value.count })).sort((a, b) => a.currency.localeCompare(b.currency));
}

/** Thirty calendar days starting with the supplied date, without local-time arithmetic. */
export function renewalWindow(day: string) {
  calendarDate.parse(day); const date = new Date(`${day}T00:00:00.000Z`); date.setUTCDate(date.getUTCDate() + 30);
  if (date.getUTCFullYear() > 9999) throw new Error("Date is outside the supported renewal window.");
  return { start: day, end: date.toISOString().slice(0, 10) };
}
export function upcomingSubscriptions(subscriptions: Subscription[], day: string) {
  const { start, end } = renewalWindow(day), rows = subscriptions.filter((item) => !item.cancelled && item.renewal_date >= start && item.renewal_date < end).sort((a, b) => a.renewal_date.localeCompare(b.renewal_date) || a.id.localeCompare(b.id));
  return { items: rows.slice(0, 5).map(({ id, name, renewal_date, amount_minor, currency, frequency }) => ({ id, name, renewal_date, amount_minor, currency, frequency })), more: rows.length > 5 };
}
/** Prepare a standalone expense for explicit review, never an automatic charge. */
export function subscriptionExpenseDraft(subscription: Pick<Subscription, "name" | "renewal_date" | "cancelled" | "amount_minor" | "currency">) {
  if (subscription.cancelled || !subscription.name.trim()) return null;
  return { kind: "expense" as const, description: subscription.name.trim(), amount_minor: subscription.amount_minor, currency: subscription.currency, category: "Subscriptions", transaction_date: subscription.renewal_date, notes: "Prepared from a subscription. Confirm the date and amount before saving." };
}
/** Calculate one proposed renewal; monthly/yearly dates clamp to the target month's last day. */
export function nextRenewalDate(subscription: Pick<Subscription, "renewal_date" | "frequency" | "cancelled">) {
  if (subscription.cancelled || !calendarDate.safeParse(subscription.renewal_date).success) return null;
  const [year, month, day] = subscription.renewal_date.split("-").map(Number);
  if (subscription.frequency === "weekly") {
    const date = new Date(`${subscription.renewal_date}T00:00:00.000Z`); date.setUTCDate(date.getUTCDate() + 7);
    return date.getUTCFullYear() <= 9999 ? date.toISOString().slice(0, 10) : null;
  }
  let targetYear = year, targetMonth = month;
  if (subscription.frequency === "monthly") { targetMonth++; if (targetMonth === 13) { targetMonth = 1; targetYear++; } }
  else if (subscription.frequency === "yearly") targetYear++;
  else return null;
  if (targetYear > 9999) return null;
  const leap = targetYear % 4 === 0 && (targetYear % 100 !== 0 || targetYear % 400 === 0), days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return `${String(targetYear).padStart(4, "0")}-${String(targetMonth).padStart(2, "0")}-${String(Math.min(day, days[targetMonth - 1])).padStart(2, "0")}`;
}
