"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { interactionInput, type Interaction, type Person } from "@/lib/people";
import { deviceInteractions, deviceSaveInteraction, deviceRemoveInteraction } from "@/lib/client/device-people";
import { Button } from "./ui/button";
import { message } from "./dialogs";

function localTime(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function PeopleInteractions({ managed, writable, person }: { managed: boolean; writable: boolean; person: Person }) {
  const [items, setItems] = useState<Interaction[]>([]), [editing, setEditing] = useState<Interaction | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => {
    let active = true;
    (managed ? json<Interaction[]>(`/api/people/${person.id}/interactions`) : deviceInteractions(person.id)).then((data) => { if (active) setItems(data); }).catch((error) => { if (active) setStatus(message(error)); });
    return () => { active = false; };
  }, [managed, person.id]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    void run(async () => {
      const value = String(data.get("occurred_at") || "");
      const occurred_at = editing && value === localTime(editing.occurred_at) ? editing.occurred_at : new Date(value).toISOString();
      const body = interactionInput.parse({ occurred_at, kind: data.get("kind"), notes: data.get("notes") });
      const saved = managed ? await json<Interaction>(editing ? `/api/people/${person.id}/interactions/${editing.id}` : `/api/people/${person.id}/interactions`, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) : await deviceSaveInteraction(person.id, body, editing?.id);
      setItems((current) => [saved, ...current.filter((item) => item.id !== saved.id)].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))); setEditing(null); setCreating(false); setStatus("Interaction saved.");
    });
  }
  return <section className="list-panel" style={{ padding: 16, marginTop: 16 }}><h3>Interactions with {person.name}</h3><p>Record a meeting, call or other interaction. Nothing is sent to this person.</p>
    {status && <p role="status">{status}</p>}
    {writable && !creating && !editing && <Button variant="outline" onClick={() => setCreating(true)}>Add interaction</Button>}
    {(creating || editing) && <form key={editing?.id || "new"} className="editor" onSubmit={submit}>
      <label>When<input name="occurred_at" type="datetime-local" required defaultValue={localTime(editing?.occurred_at || new Date().toISOString())} /></label>
      <label>Type<input name="kind" required maxLength={80} placeholder="Meeting, call, or other" defaultValue={editing?.kind || ""} /></label>
      <label>Notes<textarea name="notes" rows={3} maxLength={4000} defaultValue={editing?.notes || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button><Button disabled={busy}>Save interaction</Button></footer>
    </form>}
    {!items.length && <p>No interactions recorded.</p>}
    {items.map((item) => <article className="reminder-row" key={item.id}><div className="reminder-copy"><strong>{item.kind}</strong><small>{new Date(item.occurred_at).toLocaleString()}</small>{item.notes && <p className="body-copy">{item.notes}</p>}</div>
      {writable && <div className="snooze-actions"><button disabled={busy} onClick={() => { setCreating(false); setEditing(item); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/people/${person.id}/interactions/${item.id}`, { method: "DELETE" }); else await deviceRemoveInteraction(person.id, item.id); setItems((current) => current.filter((entry) => entry.id !== item.id)); setConfirm(null); setStatus("Interaction deleted."); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
  </section>;
}
