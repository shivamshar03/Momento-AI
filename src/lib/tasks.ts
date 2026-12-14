import { z } from "zod";
import { calendarDate } from "./calendar-date";
import { monthBounds } from "./finance";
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

export type TaskDayCount = { day: string; task_count: number };
export function taskCalendarCounts(tasks: Task[], month: string): TaskDayCount[] { const { start,end } = monthBounds(month), counts = new Map<string,number>(); for (const task of tasks) if (task.due_date && task.due_date >= start && task.due_date < end) counts.set(task.due_date,(counts.get(task.due_date) || 0)+1); return Array.from(counts,([day,task_count]) => ({ day,task_count })).sort((a,b) => a.day.localeCompare(b.day)); }

export type OverdueTask = Pick<Task, "id" | "title" | "status" | "due_date">;
/** Order oldest due date first, then ID descending, matching the managed query. */
export function overdueTaskPreview(tasks: Task[], day: string): { items: OverdueTask[]; more: boolean } {
  calendarDate.parse(day);
  const rows = tasks.filter((task) => task.status !== "done" && task.due_date !== null && task.due_date < day)
    .sort((a, b) => a.due_date! < b.due_date! ? -1 : a.due_date! > b.due_date! ? 1 : a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
  return { items: rows.slice(0, 5).map(({ id, title, status, due_date }) => ({ id, title, status, due_date })), more: rows.length > 5 };
}

export const taskSearchInput = z.object({ query: z.string().trim().min(1).max(120), page: z.number().int().min(0).max(10000), summary: z.boolean().default(false) }).strict();
export type TaskSearchSummary = Pick<Task, "id" | "title" | "status" | "due_date">;
