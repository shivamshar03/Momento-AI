import { z } from "zod";
export const habitInput = z.object({ title: z.string().trim().min(1).max(150), notes: z.string().trim().max(2000), archived: z.boolean() }).strict();
export type HabitInput = z.infer<typeof habitInput>;
export type Habit = HabitInput & { id: string; created: string; updated: string; checked: boolean };
