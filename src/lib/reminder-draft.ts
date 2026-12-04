import { inputSchema, type Input, type Memory } from "./memory";

/** Prepare a separate one-time reminder in the current device time zone. */
export function nextReminderDraft(item: Pick<Memory, "kind" | "title" | "collection" | "content" | "url" | "due">, days: 1 | 7): Input | null {
  if (item.kind !== "Reminder" || !item.due) return null;
  const due = new Date(item.due); if (!Number.isFinite(due.valueOf())) return null;
  due.setDate(due.getDate() + days);
  if (!Number.isFinite(due.valueOf()) || due.getFullYear() < 1 || due.getFullYear() > 9999) return null;
  const result = inputSchema.safeParse({ title: item.title, kind: "Reminder", collection: item.collection, content: item.content, url: item.url, due: due.toISOString(), done: false, pinned: false });
  return result.success ? result.data : null;
}
