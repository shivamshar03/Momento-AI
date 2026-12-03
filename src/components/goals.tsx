"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceGoals, deviceSaveGoal, deviceRemoveGoal } from "@/lib/client/device-goals";
import { goalInput, goalPercent, goalReminder, type Goal } from "@/lib/goals";
import type { Input } from "@/lib/memory";
import { message } from "./dialogs";
import { Button } from "./ui/button";
import { GoalMilestones } from "./goal-milestones";
export function Goals({ managed, writable, reviewReminder }: { managed: boolean; writable: boolean; reviewReminder: (draft: Input) => void }) {
  const [milestoneGoal, setMilestoneGoal] = useState<string | null>(null);
  const [items, setItems] = useState<Goal[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Goal | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setFailed(false);
    (managed ? json<{ items: Goal[]; nextPage: number | null }>(`/api/goals?page=${page}`, { signal: controller.signal }) : deviceGoals(page)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setFailed(true); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, page, reload]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); void run(async () => {
    const value = goalInput.parse({ title: data.get("title"), description: data.get("description"), target: Number(data.get("target")), progress: Number(data.get("progress")), unit: data.get("unit"), target_date: data.get("target_date") || null, completed: data.has("completed") });
    if (managed) await json(editing ? `/api/goals/${editing.id}` : "/api/goals", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }); else await deviceSaveGoal(value, editing?.id);
    setEditing(null); setCreating(false); setPage(0); setReload((n) => n + 1); setStatus("Goal saved.");
  }); }
  return <section className="list-panel" style={{ padding: 20 }}><h2>Goals</h2><p>Set a target and update your progress manually. Reaching the target does not automatically mark the goal complete. Reminder drafts use 9:00 AM on the target date in your device time zone and must be reviewed and saved. {managed ? "Goals are private to your account." : "Goals stay in this browser profile and are not synchronized."}</p>
    {status && <p role="status">{status}</p>}{loading && <p role="status">Loading goals…</p>}
    {writable && !failed && !creating && !editing && <Button disabled={loading} onClick={() => setCreating(true)}>Add goal</Button>}
    {(creating || editing) && <form className="editor" key={editing?.id || "new"} onSubmit={submit}>
      <label>Goal<input name="title" maxLength={150} required defaultValue={editing?.title || ""} /></label><label>Description<textarea name="description" maxLength={2000} defaultValue={editing?.description || ""} /></label>
      <label>Target<input name="target" type="number" min="1" max="1000000000" step="1" required defaultValue={editing?.target || 1} /></label><label>Current progress<input name="progress" type="number" min="0" max="1000000000" step="1" required defaultValue={editing?.progress ?? 0} /></label>
      <label>Unit (optional)<input name="unit" maxLength={40} defaultValue={editing?.unit || ""} placeholder="books, sessions…" /></label><label>Target date (optional)<input name="target_date" type="date" min="0001-01-01" defaultValue={editing?.target_date || ""} /></label>
      <label className="check-option"><input name="completed" type="checkbox" defaultChecked={editing?.completed || false} /> Mark goal completed</label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save goal"}</Button></footer>
    </form>}
    {!loading && !failed && !items.length && <p>No goals on this page.</p>}
    {items.map((item) => <article key={item.id} className="reminder-row"><div className="reminder-copy"><strong>{item.title}</strong><small>{item.completed ? "Completed" : "In progress"}{item.target_date && ` · Target ${item.target_date}`}</small><p>{item.progress} / {item.target} {item.unit}</p><progress aria-label={`Progress for ${item.title}`} value={goalPercent(item)} max={100} /> {goalPercent(item)}%{item.description && <p className="body-copy">{item.description}</p>}<button className="text-link" onClick={() => setMilestoneGoal(milestoneGoal === item.id ? null : item.id)}>{milestoneGoal === item.id ? "Hide milestones" : "View milestones"}</button>{milestoneGoal === item.id && <GoalMilestones goalId={item.id} managed={managed} writable={writable} />}</div>{writable && <div className="snooze-actions">{!item.completed && item.target_date && <button disabled={busy} onClick={() => { const draft = goalReminder(item); if (draft) reviewReminder(draft); else setStatus("The target date at 9:00 AM has passed or is invalid. Create a reminder manually if needed."); }}>Prepare target reminder</button>}<button disabled={busy} onClick={() => { setCreating(false); setEditing(item); }}>Edit progress</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/goals/${item.id}`, { method: "DELETE" }); else await deviceRemoveGoal(item.id); setConfirm(null); if (milestoneGoal === item.id) setMilestoneGoal(null); if (editing?.id === item.id) setEditing(null); setPage(0); setReload((n) => n + 1); setStatus("Goal deleted."); })}>Confirm delete goal and milestones</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
    <footer><Button variant="outline" disabled={loading || busy || page === 0} onClick={() => setPage(page - 1)}>Previous</Button>{next !== null && <Button variant="outline" disabled={loading || busy} onClick={() => setPage(next)}>Next</Button>}</footer>
  </section>;
}
