"use client";
import { useEffect, useState } from "react";
import { ListChecks, ChevronRight } from "lucide-react";
import { deviceTaskDay } from "@/lib/client/device-tasks";
import { json } from "@/lib/client/workspace";
import type { Task } from "@/lib/tasks";
import { dashboardTaskPreview } from "@/lib/dashboard";

export function TodayTasks({ managed, day, go }: { managed: boolean; day: string; go: (view: string) => void }) {
  const [items, setItems] = useState<Task[]>([]), [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!day) return;
    let active = true;
    const controller = new AbortController();
    setLoading(true); setFailed(false); setItems([]); setMore(false);
    const request = managed ? json<{ items: Task[]; nextPage: number | null }>(`/api/tasks/day?${new URLSearchParams({ day, page: "0" })}`, { signal: controller.signal }) : deviceTaskDay(day, 0);
    request.then((result) => { if (active) { const preview = dashboardTaskPreview(result.items, result.nextPage); setItems(preview.items); setMore(preview.more); } })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [managed, day, retry]);
  return <section className="list-panel today-tasks"><div className="panel-head"><div><ListChecks size={17} /><h2>Today's tasks</h2></div><button onClick={() => go("Tasks")}>View tasks<ChevronRight size={14} /></button></div>
    <div className="today-tasks-content"><p className="today-tasks-hint">Tasks due today, based on your device date.</p>
      {loading && <p role="status">Loading tasks…</p>}
      {failed && <p role="alert">Tasks are unavailable. <button className="text-link" onClick={() => setRetry((n) => n + 1)}>Try again</button></p>}
      {!loading && !failed && !items.length && <p>No tasks are due today.</p>}
      {!loading && !failed && items.map((task) => <button className="today-task" key={task.id} onClick={() => go("Tasks")} aria-label={`Open Tasks: ${task.title}`}><span>{task.title}</span><small>{task.status === "done" ? "Done" : task.status === "in_progress" ? "In progress" : "To do"}</small></button>)}
      {!loading && !failed && more && <p>More tasks due today are available in Tasks.</p>}
    </div>
  </section>;
}
