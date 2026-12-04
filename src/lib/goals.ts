import { z } from "zod";
import { calendarDate } from "./calendar-date";
import { futureDateAtNine } from "./inventory";
export const goalInput = z.object({ title: z.string().trim().min(1).max(150), description: z.string().trim().max(2000), target: z.number().int().min(1).max(1000000000), progress: z.number().int().min(0).max(1000000000), unit: z.string().trim().max(40), target_date: calendarDate.nullable(), completed: z.boolean(), priority: z.enum(["", "low", "medium", "high"]).optional(), horizon: z.enum(["", "short", "long"]).optional() }).strict();
export type GoalInput = z.infer<typeof goalInput>;
export type Goal = GoalInput & { id: string; created: string; updated: string };
export function goalPercent(goal: Pick<Goal, "target" | "progress">) { return Math.min(100, Math.floor(goal.progress / goal.target * 100)); }

/** Prepare a one-time target-date reminder for explicit user review. */
export function goalReminder(goal: Pick<Goal, "title" | "target_date" | "completed">, now = new Date()) {
  const due = futureDateAtNine(goal.target_date, now);
  if (!due || goal.completed || !goal.title.trim()) return null;
  return { title: `Goal target: ${goal.title.trim()}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time goal target reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
}
export const milestoneInput = z.object({ title: z.string().trim().min(1).max(150), completed: z.boolean() }).strict();
export type MilestoneInput = z.infer<typeof milestoneInput>;
export type Milestone = MilestoneInput & { id: string; goal_id: string; created: string; updated: string };

export type GoalHistory = { id: string; goal_id: string; target: number; progress: number; unit: string; completed: boolean; recorded_at: string };
export function goalProgressChanged(before: Pick<Goal, "target" | "progress" | "unit" | "completed">, after: Pick<Goal, "target" | "progress" | "unit" | "completed">) { return before.target !== after.target || before.progress !== after.progress || before.unit !== after.unit || before.completed !== after.completed; }
