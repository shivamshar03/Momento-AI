import { z } from "zod";
import { calendarDate } from "./calendar-date";
export const taskStatuses = ["todo", "in_progress", "done"] as const;
export const taskInput = z.object({ title: z.string().trim().min(1).max(150), notes: z.string().trim().max(2000), status: z.enum(taskStatuses), priority: z.enum(["low", "medium", "high"]), due_date: calendarDate.nullable() }).strict();
export type TaskInput = z.infer<typeof taskInput>;
export type Task = TaskInput & { id: string; created: string; updated: string };
export function taskOverdue(task: Pick<Task, "status" | "due_date">, day: string) { calendarDate.parse(day); return task.status !== "done" && !!task.due_date && task.due_date < day; }

export const subtaskInput = z.object({ title: z.string().trim().min(1).max(150), done: z.boolean() }).strict();
export type SubtaskInput = z.infer<typeof subtaskInput>;
export type Subtask = SubtaskInput & { id: string; task_id: string; created: string; updated: string };

export type TaskHistory = TaskInput & { id: string; task_id: string; recorded_at: string };
export function taskChanged(before: TaskInput, after: TaskInput) { return before.title !== after.title || before.notes !== after.notes || before.status !== after.status || before.priority !== after.priority || before.due_date !== after.due_date; }
