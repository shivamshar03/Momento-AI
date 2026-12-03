import { z } from "zod";
export const currencies = ["INR", "USD", "EUR", "GBP"] as const;
export const transactionInput = z.object({
  kind: z.enum(["income", "expense"]), description: z.string().trim().min(1).max(150),
  amount_minor: z.number().int().min(1).max(999999999999), currency: z.enum(currencies),
  category: z.string().trim().min(1).max(100), transaction_date: z.iso.date(), notes: z.string().trim().max(2000),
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
