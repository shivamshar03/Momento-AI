"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceTaskSearchSummary } from "@/lib/client/device-tasks";
import type { TaskSearchSummary } from "@/lib/tasks";
import { Button } from "./ui/button";
const labels = { todo: "To do", in_progress: "In progress", done: "Done" } as const;
export function SearchTaskResults({ query, managed, scope, select }: { query: string; managed: boolean; scope: string | null; select: (title: string) => void }) {
  const [items, setItems] = useState<TaskSearchSummary[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController(); setLoading(true); setFailed(false);
    const timer = setTimeout(() => {
      (managed ? json<{ items: TaskSearchSummary[]; nextPage: number | null }>("/api/tasks/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, page, summary: true }), signal: controller.signal }) : deviceTaskSearchSummary(query, page))
        .then((result) => { if (!controller.signal.aborted) { setItems((old) => page === 0 ? result.items : [...old, ...result.items]); setNext(result.nextPage); } })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, managed, scope, page, retry]);
  return <div className="search-people"><h3>Tasks</h3>{!scope && <p>Task search requires an updated session. Refresh the workspace to try again.</p>}{loading && <p role="status">Searching tasks…</p>}{failed && <p role="alert">Task search is unavailable. <button type="button" className="text-link" onClick={() => setRetry((value) => value + 1)}>Try again</button></p>}{scope && !loading && !failed && !items.length && <p>No tasks match.</p>}{items.map((task) => <button key={task.id} type="button" data-search-result onClick={() => select(task.title)}><span><strong>{task.title}</strong><small>{labels[task.status]}{task.due_date ? ` · Due ${task.due_date}` : ""} · Search in Tasks</small></span></button>)}{next !== null && <Button type="button" variant="outline" disabled={loading} onClick={() => setPage(next)}>Show more tasks</Button>}</div>;
}
