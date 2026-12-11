"use client";
import { useEffect, useState } from "react";
import { ListChecks, ChevronRight } from "lucide-react";
import { deviceOverdueTasks, deviceTaskDay } from "@/lib/client/device-tasks";
import { json } from "@/lib/client/workspace";
import type { Task, OverdueTask } from "@/lib/tasks";
import { dashboardTaskPreview } from "@/lib/dashboard";

export function TodayTasks({ managed, day, go }: { managed: boolean; day: string; go: (view: string) => void }) {
  const [items, setItems] = useState<Task[]>([]), [more, setMore] = useState(false);
  const [overdue, setOverdue] = useState<OverdueTask[]>([]), [moreOverdue, setMoreOverdue] = useState(false), [overdueLoading, setOverdueLoading] = useState(true), [overdueFailed, setOverdueFailed] = useState(false), [overdueRetry, setOverdueRetry] = useState(0);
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
  useEffect(() => {
    if (!day) return;
    let active = true;
    const controller = new AbortController();
    setOverdueLoading(true); setOverdueFailed(false); setOverdue([]); setMoreOverdue(false);
    const request = managed ? json<{ items: OverdueTask[]; more: boolean }>(`/api/tasks/overdue?${new URLSearchParams({ day })}`, { signal: controller.signal }) : deviceOverdueTasks(day);
    request.then((result) => { if (active) { setOverdue(result.items); setMoreOverdue(result.more); } })
      .catch(() => { if (active) setOverdueFailed(true); })
      .finally(() => { if (active) setOverdueLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [managed, day, overdueRetry]);
  return <section className="list-panel today-tasks"><div className="panel-head"><div><ListChecks size={17} /><h2>Today's tasks</h2></div><button onClick={() => go("Tasks")}>View tasks<ChevronRight size={14} /></button></div>
    <div className="today-tasks-content"><p className="today-tasks-hint">Tasks due today, based on your device date.</p>
      {loading && <p role="status">Loading tasks…</p>}
      {failed && <p role="alert">Tasks are unavailable. <button className="text-link" onClick={() => setRetry((n) => n + 1)}>Try again</button></p>}
      {!loading && !failed && !items.length && <p>No tasks are due today.</p>}
      {!loading && !failed && items.map((task) => <button className="today-task" key={task.id} onClick={() => go("Tasks")} aria-label={`Open Tasks: ${task.title}`}><span>{task.title}</span><small>{task.status === "done" ? "Done" : task.status === "in_progress" ? "In progress" : "To do"}</small></button>)}
      {!loading && !failed && more && <p>More tasks due today are available in Tasks.</p>}
      <h3 className="overdue-heading">Overdue tasks</h3>
      {overdueLoading && <p role="status">Loading overdue tasks…</p>}
      {overdueFailed && <p role="alert">Overdue tasks are unavailable. <button className="text-link" onClick={() => setOverdueRetry((n) => n + 1)}>Try again</button></p>}
      {!overdueLoading && !overdueFailed && !overdue.length && <p>No overdue tasks.</p>}
      {!overdueLoading && !overdueFailed && overdue.map((task) => <button className="today-task" key={task.id} onClick={() => go("Tasks")} aria-label={`Open Tasks: ${task.title}, due ${task.due_date}`}><span>{task.title}</span><small>Due {task.due_date}</small></button>)}
      {!overdueLoading && !overdueFailed && moreOverdue && <p>More overdue tasks are available in Tasks.</p>}
    </div>
  </section>;
}
