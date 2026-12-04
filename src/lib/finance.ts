import { z } from "zod";
import { calendarDate } from "./calendar-date";
export const currencies = ["INR", "USD", "EUR", "GBP"] as const;
export const transactionFilters = z.object({ kind: z.enum(["income", "expense"]).optional(), currency: z.enum(currencies).optional(), from: calendarDate.optional(), to: calendarDate.optional() }).strict().refine((value) => !value.from || !value.to || value.from <= value.to, { message: "Start date must be on or before end date.", path: ["to"] });
export type TransactionFilters = z.infer<typeof transactionFilters>;
export const transactionQuery = z.string().trim().max(120);
export const transactionInput = z.object({
  kind: z.enum(["income", "expense"]), description: z.string().trim().min(1).max(150),
  amount_minor: z.number().int().min(1).max(999999999999), currency: z.enum(currencies),
  category: z.string().trim().min(1).max(100), transaction_date: calendarDate, notes: z.string().trim().max(2000),
}).strict();
export type TransactionInput = z.infer<typeof transactionInput>;
export type FinanceTransaction = TransactionInput & { id: string; created: string; updated: string };
/** All supported currencies use two decimal minor units; never use floating-point arithmetic. */
export function parseAmount(raw: string) {
  const text = raw.trim();
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) throw new Error("Enter an amount with up to two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (minor < 1 || minor > 999999999999) throw new Error("Enter an amount greater than zero within the supported limit.");
  return minor;
}
export function formatAmount(minor: number) { return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`; }

export type FinanceSummary = { currency: (typeof currencies)[number]; kind: "income" | "expense"; total_minor: string };
/** Validate a calendar month and derive an exclusive end without time zone conversion. */
export function monthBounds(month: string) {
  if (!/^(?:[0-9]{4})-(?:0[1-9]|1[0-2])$/.test(month)) throw new Error("Enter a valid month.");
  const year = Number(month.slice(0, 4)), m = Number(month.slice(5));
  if (year < 1 || year > 9998) throw new Error("Enter a year between 0001 and 9998.");
  const nextYear = m === 12 ? year + 1 : year, nextMonth = m === 12 ? 1 : m + 1;
  return { start: `${month}-01`, end: `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-01` };
}
export function formatMinorTotal(value: string) {
  if (!/^\d+$/.test(value)) throw new Error("Invalid total.");
  const amount = BigInt(value); return `${amount / BigInt(100)}.${String(amount % BigInt(100)).padStart(2, "0")}`;
}
export function summarizeTransactions(rows: FinanceTransaction[], month: string): FinanceSummary[] {
  const { start, end } = monthBounds(month), grouped = new Map<string, { currency: FinanceSummary["currency"]; kind: FinanceSummary["kind"]; amount: bigint }>();
  for (const row of rows) {
    if (row.transaction_date < start || row.transaction_date >= end) continue;
    const key = `${row.currency}:${row.kind}`, existing = grouped.get(key);
    grouped.set(key, { currency: row.currency, kind: row.kind, amount: (existing?.amount || BigInt(0)) + BigInt(row.amount_minor) });
  }
  return Array.from(grouped.values()).map(({ currency, kind, amount }) => ({ currency, kind, total_minor: amount.toString() })).sort((a, b) => a.currency.localeCompare(b.currency) || a.kind.localeCompare(b.kind));
}

export type CategorySummary = { currency: (typeof currencies)[number]; category: string; total_minor: string; is_other: boolean };
/** Group exact spending amounts; keep the top 20 categories per currency. */
export function summarizeCategories(rows: FinanceTransaction[], month: string): CategorySummary[] {
  const { start, end } = monthBounds(month), grouped = new Map<string, { currency: CategorySummary["currency"]; category: string; amount: bigint }>();
  for (const row of rows) {
    if (row.kind !== "expense" || row.transaction_date < start || row.transaction_date >= end) continue;
    const key = JSON.stringify([row.currency, row.category]), existing = grouped.get(key);
    grouped.set(key, { currency: row.currency, category: row.category, amount: (existing?.amount || BigInt(0)) + BigInt(row.amount_minor) });
  }
  const output: CategorySummary[] = [];
  for (const currency of currencies) {
    const matches = Array.from(grouped.values()).filter((entry) => entry.currency === currency).sort((a, b) => a.amount === b.amount ? (a.category < b.category ? -1 : a.category > b.category ? 1 : 0) : a.amount > b.amount ? -1 : 1);
    for (const item of matches.slice(0, 20)) output.push({ currency, category: item.category, total_minor: item.amount.toString(), is_other: false });
    if (matches.length > 20) output.push({ currency, category: "", total_minor: matches.slice(20).reduce((sum, item) => sum + item.amount, BigInt(0)).toString(), is_other: true });
  }
  return output;
}

export const budgetInput = z.object({ currency: z.enum(currencies), limit_minor: z.number().int().min(1).max(999999999999) }).strict();
export type FinanceBudget = z.infer<typeof budgetInput> & { month: string; updated: string };
/** Exact nonnegative remaining/overage in minor units. */
export function budgetDifference(limit: number, spent: string) {
  if (!/^\d+$/.test(spent)) throw new Error("Invalid spending total.");
  const difference = BigInt(limit) - BigInt(spent);
  return { exceeded: difference < BigInt(0), amount: (difference < BigInt(0) ? -difference : difference).toString() };
}
/** Percentages are per-currency shares of the displayed categories and combined remainder. */
export function categoryShares(rows: CategorySummary[]) {
  const totals = new Map<CategorySummary["currency"], bigint>();
  for (const row of rows) {
    if (!/^\d+$/.test(row.total_minor)) throw new Error("Invalid category total.");
    totals.set(row.currency, (totals.get(row.currency) || BigInt(0)) + BigInt(row.total_minor));
  }
  return rows.map((row) => { const total = totals.get(row.currency) || BigInt(0); return { ...row, percent: total === BigInt(0) ? 0 : Number(BigInt(row.total_minor) * BigInt(100) / total) }; });
}
export type FinanceTrend = { month: string; currency: (typeof currencies)[number]; total_minor: string };
export function trendWindow(month: string) {
  const { end } = monthBounds(month), date = new Date(`${end}T00:00:00.000Z`);
  if (date.getUTCFullYear() < 2) throw new Error("Trends require a year from 0002 onward.");
  date.setUTCMonth(date.getUTCMonth() - 6);
  return { start: date.toISOString().slice(0, 10), end };
}
export function expenseTrend(rows: FinanceTransaction[], month: string): FinanceTrend[] {
  const { start, end } = trendWindow(month), grouped = new Map<string, { month: string; currency: FinanceTrend["currency"]; total: bigint }>();
  for (const row of rows) {
    if (row.kind !== "expense" || row.transaction_date < start || row.transaction_date >= end) continue;
    const month = row.transaction_date.slice(0, 7), key = `${month}:${row.currency}`, prior = grouped.get(key);
    grouped.set(key, { month, currency: row.currency, total: (prior?.total || BigInt(0)) + BigInt(row.amount_minor) });
  }
  return Array.from(grouped.values()).map(({ month, currency, total }) => ({ month, currency, total_minor: total.toString() })).sort((a, b) => a.month.localeCompare(b.month) || a.currency.localeCompare(b.currency));
}
export function trendBars(rows: FinanceTrend[]) {
  const maxima = new Map<FinanceTrend["currency"], bigint>();
  for (const row of rows) { if (!/^\d+$/.test(row.total_minor)) throw new Error("Invalid trend total."); const amount = BigInt(row.total_minor); if (amount > (maxima.get(row.currency) || BigInt(0))) maxima.set(row.currency, amount); }
  return rows.map((row) => { const max = maxima.get(row.currency) || BigInt(0); return { ...row, percent: max === BigInt(0) ? 0 : Number(BigInt(row.total_minor) * BigInt(100) / max) }; });
}
