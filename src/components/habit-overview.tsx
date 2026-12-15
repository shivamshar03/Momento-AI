"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { deviceHabits } from "@/lib/client/device-habits";
import { json } from "@/lib/client/workspace";
import { habitScheduled, type Habit } from "@/lib/habits";
import { dashboardHabitPreview } from "@/lib/dashboard";

export function HabitOverview({ managed, scope, day, go, openHabit }: { managed: boolean; scope: string | null; day: string; go: (view: string) => void; openHabit: (id: string) => void }) {
  const [items, setItems] = useState<Habit[]>([]), [more, setMore] = useState(false), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!scope || !day) return;
    let active = true; const controller = new AbortController();
    setLoading(true); setFailed(false); setItems([]); setMore(false);
    const request = managed ? json<{ items: Habit[]; nextPage: number | null }>(`/api/habits?${new URLSearchParams({ day, page: "0" })}`, { signal: controller.signal }) : deviceHabits(0, day);
    request.then((result) => { if (active) { const preview = dashboardHabitPreview(result.items, result.nextPage); setItems(preview.items); setMore(preview.more); } })
      .catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [managed, scope, day, retry]);
  return <section className="list-panel today-tasks"><div className="panel-head"><div><CheckCircle2 size={17} /><h3>Recent habits</h3></div><button onClick={() => go("Habits")}>View habits<ChevronRight size={14} /></button></div>
    <div className="today-tasks-content"><p className="today-tasks-hint">Check-ins for {day || "today"}, based on your device date. Recently updated habits include archived ones.</p>
      {!scope && <p>Habits require an updated session. Refresh the workspace to try again.</p>}
      {scope && (!day || loading) && <p role="status">Loading habits…</p>}
      {scope && failed && <p role="alert">Habits are unavailable. <button className="text-link" onClick={() => setRetry((value) => value + 1)}>Try again</button></p>}
      {scope && day && !loading && !failed && !items.length && <p>No habits yet.</p>}
      {scope && day && !loading && !failed && items.map((habit) => <button className="today-task" key={habit.id} onClick={() => openHabit(habit.id)}><span>{habit.title}</span><small>{habit.archived ? "Archived · " : ""}{habit.checked ? "Checked in" : "Not checked in"} · {habitScheduled(habit.schedule_mask ?? 127, day) ? "Scheduled" : "Not scheduled"}</small></button>)}
      {scope && day && !loading && !failed && more && <p>More habits are available in Habits.</p>}
    </div>
  </section>;
}
