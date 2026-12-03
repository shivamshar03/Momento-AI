import { z } from "zod";
export const goalInput = z.object({ title: z.string().trim().min(1).max(150), description: z.string().trim().max(2000), target: z.number().int().min(1).max(1000000000), progress: z.number().int().min(0).max(1000000000), unit: z.string().trim().max(40), target_date: z.iso.date().nullable(), completed: z.boolean() }).strict();
export type GoalInput = z.infer<typeof goalInput>;
export type Goal = GoalInput & { id: string; created: string; updated: string };
export function goalPercent(goal: Pick<Goal, "target" | "progress">) { return Math.min(100, Math.floor(goal.progress / goal.target * 100)); }
