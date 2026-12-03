import { z } from "zod";
export const loanInput = z.object({ direction: z.enum(["lent", "borrowed"]), person: z.string().trim().min(1).max(150), loan_date: z.iso.date(), due_date: z.iso.date().nullable(), returned: z.boolean(), notes: z.string().trim().max(2000) }).refine((value) => !value.due_date || value.due_date >= value.loan_date, { message: "The due date cannot be before the loan date.", path: ["due_date"] });
export type LoanInput = z.infer<typeof loanInput>;
export type Loan = LoanInput & { id: string; memory_id: string; created: string; updated: string };
