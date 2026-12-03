import { z } from "zod";
import { futureDateAtNine } from "./inventory";
import type { Memory } from "./memory";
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
