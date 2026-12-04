import { z } from "zod";
import { futureDateAtNine } from "./inventory";
import type { Memory } from "./memory";
import { thirtyDayWindow } from "./calendar-date";
export const loanInput = z.object({ direction: z.enum(["lent", "borrowed"]), person: z.string().trim().min(1).max(150), loan_date: z.iso.date(), due_date: z.iso.date().nullable(), returned: z.boolean(), notes: z.string().trim().max(2000) }).refine((value) => !value.due_date || value.due_date >= value.loan_date, { message: "The due date cannot be before the loan date.", path: ["due_date"] });
export type LoanInput = z.infer<typeof loanInput>;
export type Loan = LoanInput & { id: string; memory_id: string; created: string; updated: string };

/** Prepare a reviewed, one-time return reminder without modifying a loan. */
export function loanReminder(item: Pick<Memory, "title" | "collection">, loan: Pick<Loan, "direction" | "person" | "due_date" | "returned">, now = new Date()) {
  const due = futureDateAtNine(loan.due_date, now);
  if (!due || loan.returned || !item.title.trim() || !loan.person.trim()) return null;
  const title = loan.direction === "lent" ? `Follow up on ${item.title.trim()}` : `Return ${item.title.trim()}`;
  return { title: title.slice(0, 150), kind: "Reminder" as const, collection: item.collection, content: `One-time ${loan.direction === "lent" ? "lent" : "borrowed"} item reminder for ${loan.person.trim()}. Review the date and time before saving.`, url: "", due: due.toISOString(), done: false, pinned: false };
}

export type DueLoan = { id: string; memory_id: string; title: string; direction: "lent" | "borrowed"; person: string; due_date: string };
export function dueLoans(memories: Memory[], loans: Loan[], day: string) {
  const { end } = thirtyDayWindow(day), records = new Map(memories.filter((item) => item.kind === "Item").map((item) => [item.id, item])), rows: DueLoan[] = [];
  for (const loan of loans) { const item = records.get(loan.memory_id); if (item && !loan.returned && loan.due_date && loan.due_date < end) rows.push({ id: loan.id, memory_id: item.id, title: item.title, direction: loan.direction, person: loan.person, due_date: loan.due_date }); }
  rows.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.id.localeCompare(b.id)); return { items: rows.slice(0, 5), more: rows.length > 5 };
}
