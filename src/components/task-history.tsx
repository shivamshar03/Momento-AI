"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceTaskHistory } from "@/lib/client/device-tasks";
import type { TaskHistory } from "@/lib/tasks";
import { message } from "./dialogs";
export function TaskHistoryView({ taskId, managed }: { taskId: string; managed: boolean }) {
 const [items,setItems] = useState<TaskHistory[]>([]), [loading,setLoading] = useState(true), [error,setError] = useState("");
 useEffect(() => { let active = true; (managed ? json<TaskHistory[]>(`/api/tasks/${taskId}/history`) : deviceTaskHistory(taskId)).then((rows) => { if (active) setItems(rows); }).catch((e) => { if (active) setError(message(e)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; },[taskId,managed]);
 return <section><h4>Task history</h4><p>Up to 100 snapshots of task details after history was enabled. Deleting the task also deletes its history; subtask changes are not included.</p>{loading && <p role="status">Loading history…</p>}{error && <p role="status">{error}</p>}{!loading && !error && !items.length && <p>No history recorded yet.</p>}{items.map((item) => <article key={item.id}><small>{new Date(item.recorded_at).toLocaleString()} · {item.status} · {item.priority} priority{item.due_date && ` · Due ${item.due_date}`}</small><p>{item.title}</p>{item.notes && <p className="body-copy">{item.notes}</p>}</article>)}</section>;
}
