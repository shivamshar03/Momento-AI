"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceGoalHistory } from "@/lib/client/device-goals";
import type { GoalHistory } from "@/lib/goals";
import { message } from "./dialogs";
export function GoalHistoryView({ goalId, managed }: { goalId: string; managed: boolean }) {
  const [items, setItems] = useState<GoalHistory[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState("");
  useEffect(() => { let active = true; (managed ? json<GoalHistory[]>(`/api/goals/${goalId}/history`) : deviceGoalHistory(goalId)).then((rows) => { if (active) setItems(rows); }).catch((err) => { if (active) setError(message(err)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [goalId, managed]);
  return <section><h4>Progress history</h4><p>Shows up to 100 recorded changes to progress, target, unit or completion. History begins when this feature is enabled and is deleted with the goal.</p>{loading && <p role="status">Loading history…</p>}{error && <p role="status">{error}</p>}{!loading && !error && !items.length && <p>No recorded changes yet.</p>}{items.map((item) => <p key={item.id}><time dateTime={item.recorded_at}>{new Date(item.recorded_at).toLocaleString()}</time>: {item.progress} / {item.target} {item.unit} · {item.completed ? "Completed" : "In progress"}</p>)}</section>;
}
