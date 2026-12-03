"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceHabits, deviceSaveHabit, deviceRemoveHabit, deviceSetHabitCheckin, deviceHabitStreak } from "@/lib/client/device-habits";
import { habitInput, type Habit } from "@/lib/habits";
import { message } from "./dialogs";
import { Button } from "./ui/button";
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
export function Habits({ managed, writable }: { managed: boolean; writable: boolean }) {
  const [streak, setStreak] = useState<{ id: string; day: string; count: number; atLeast: boolean } | null>(null);
  const [day, setDay] = useState(today), [items, setItems] = useState<Habit[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Habit | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setFailed(false);
    (managed ? json<{ items: Habit[]; nextPage: number | null }>(`/api/habits?${new URLSearchParams({ page: String(page), day })}`, { signal: controller.signal }) : deviceHabits(page, day)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setFailed(true); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, page, day, reload]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); void run(async () => {
    const value = habitInput.parse({ title: data.get("title"), notes: data.get("notes"), archived: data.has("archived") });
    if (managed) await json(editing ? `/api/habits/${editing.id}` : "/api/habits", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }); else await deviceSaveHabit(value, editing?.id);
    setEditing(null); setCreating(false); setPage(0); setReload((n) => n + 1); setStatus("Habit saved.");
  }); }
  return <section className="list-panel" style={{ padding: 20 }}><h2>Habits</h2><p>Record check-ins for a selected calendar date. Archiving keeps previous check-ins; deleting a habit removes them. {managed ? "Records are private to your account." : "Records stay in this browser profile and are not synchronized."}</p>
    <label>Check-in date <input type="date" min="0001-01-01" value={day} onChange={(event) => { setDay(event.target.value); setStreak(null); setPage(0); }} /></label>
    {status && <p role="status">{status}</p>}{loading && <p role="status">Loading habits…</p>}
    {writable && !failed && !creating && !editing && <Button disabled={loading} onClick={() => setCreating(true)}>Add habit</Button>}
    {(creating || editing) && <form className="editor" key={editing?.id || "new"} onSubmit={submit}>
      <label>Habit<input name="title" maxLength={150} required defaultValue={editing?.title || ""} /></label><label>Notes<textarea name="notes" maxLength={2000} defaultValue={editing?.notes || ""} /></label><label className="check-option"><input name="archived" type="checkbox" defaultChecked={editing?.archived || false} /> Archive habit</label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save habit"}</Button></footer>
    </form>}
    {!loading && !failed && !items.length && <p>No habits on this page.</p>}
    {items.map((item) => <article key={item.id} className="reminder-row"><div className="reminder-copy"><strong>{item.title}</strong><small>{item.archived ? "Archived" : "Active"} · {item.checked ? `Checked in for ${day}` : `Not checked in for ${day}`}</small>{item.notes && <p className="body-copy">{item.notes}</p>}<button disabled={busy || loading} onClick={() => run(async () => { if (streak?.id === item.id && streak.day === day) { setStreak(null); return; } const value = managed ? await json<{ count: number; atLeast: boolean }>(`/api/habits/${item.id}/streak?${new URLSearchParams({ day })}`) : await deviceHabitStreak(item.id, day); setStreak({ ...value, id: item.id, day }); })}>{streak?.id === item.id && streak.day === day ? "Hide streak" : "Show streak"}</button>{streak?.id === item.id && streak.day === day && <p>{streak.atLeast ? "At least " : ""}{streak.count} consecutive checked-in days ending {day}. Up to 365 days are checked.</p>}</div>{writable && <div className="snooze-actions"><button disabled={busy || loading || (item.archived && !item.checked)} onClick={() => run(async () => { if (managed) await json(`/api/habits/${item.id}/checkins/${day}`, { method: item.checked ? "DELETE" : "PUT" }); else await deviceSetHabitCheckin(item.id, day, !item.checked); setStreak(null); setReload((n) => n + 1); setStatus(item.checked ? "Check-in removed." : "Check-in saved."); })}>{item.checked ? "Undo check-in" : "Check in"}</button><button disabled={busy} onClick={() => { setCreating(false); setEditing(item); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/habits/${item.id}`, { method: "DELETE" }); else await deviceRemoveHabit(item.id); setConfirm(null); if (editing?.id === item.id) setEditing(null); setPage(0); setReload((n) => n + 1); setStatus("Habit and its check-ins deleted."); })}>Confirm delete habit and check-ins</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
    <footer><Button variant="outline" disabled={loading || busy || page === 0} onClick={() => setPage(page - 1)}>Previous</Button>{next !== null && <Button variant="outline" disabled={loading || busy} onClick={() => setPage(next)}>Next</Button>}</footer>
  </section>;
}
