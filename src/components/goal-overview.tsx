"use client";
import { useEffect, useState } from "react";
import { ChevronRight, Target } from "lucide-react";
import { deviceGoals } from "@/lib/client/device-goals";
import { json } from "@/lib/client/workspace";
import { goalPercent, type Goal } from "@/lib/goals";
import { dashboardGoalPreview } from "@/lib/dashboard";

export function GoalOverview({ managed, scope, go, openGoal }: { managed: boolean; scope: string | null; go: (view: string) => void; openGoal: (id: string) => void }) {
  const [items, setItems] = useState<Goal[]>([]), [more, setMore] = useState(false), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!scope) return;
    let active = true; const controller = new AbortController();
    setLoading(true); setFailed(false); setItems([]); setMore(false);
    const request = managed ? json<{ items: Goal[]; nextPage: number | null }>("/api/goals?page=0", { signal: controller.signal }) : deviceGoals(0);
    request.then((result) => { if (active) { const preview = dashboardGoalPreview(result.items, result.nextPage); setItems(preview.items); setMore(preview.more); } })
      .catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [managed, scope, retry]);
  return <section className="list-panel today-tasks"><div className="panel-head"><div><Target size={17} /><h3>Recent goals</h3></div><button onClick={() => go("Goals")}>View goals<ChevronRight size={14} /></button></div>
    <div className="today-tasks-content"><p className="today-tasks-hint">Recently updated goals, including completed goals.</p>
      {!scope && <p>Goals require an updated session. Refresh the workspace to try again.</p>}
      {scope && loading && <p role="status">Loading goals…</p>}
      {scope && failed && <p role="alert">Goals are unavailable. <button className="text-link" onClick={() => setRetry((value) => value + 1)}>Try again</button></p>}
      {scope && !loading && !failed && !items.length && <p>No goals yet.</p>}
      {scope && !loading && !failed && items.map((goal) => <button className="today-task" key={goal.id} onClick={() => openGoal(goal.id)}><span>{goal.title}</span><small>{goal.completed ? "Completed · " : ""}{goal.progress} / {goal.target}{goal.unit ? ` ${goal.unit}` : ""} · {goalPercent(goal)}%</small></button>)}
      {scope && !loading && !failed && more && <p>More goals are available in Goals.</p>}
    </div>
  </section>;
}
