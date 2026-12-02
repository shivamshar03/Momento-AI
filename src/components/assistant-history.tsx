"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { historyInput, historyTitle, type HistoryEntry, type HistoryInput } from "@/lib/history";
import { Button } from "./ui/button";
import { message } from "./dialogs";

const localKey = "memento.assistantHistory.v1";
function localRead(): HistoryEntry[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(localKey) || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
export function AssistantHistory({ managed, writable, current, open }: {
  managed: boolean; writable: boolean; current: HistoryInput | null;
  open: (entry: HistoryEntry) => void;
}) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]), [search, setSearch] = useState(""), [status, setStatus] = useState(""), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null), [title, setTitle] = useState("");
  useEffect(() => {
    let active = true;
    (managed ? json<HistoryEntry[]>("/api/assistant/history") : Promise.resolve(localRead()))
      .then((items) => { if (active) setEntries(items); })
      .catch((error) => { if (active) setStatus(message(error)); });
    return () => { active = false; };
  }, [managed]);
  async function run(fn: () => Promise<void>) {
    setBusy(true); setStatus("");
    try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); }
  }
  function setLocal(items: HistoryEntry[]) { localStorage.setItem(localKey, JSON.stringify(items)); setEntries(items); }
  const filtered = entries.filter((entry) => (entry.title + " " + entry.question + " " + entry.answer).toLowerCase().includes(search.toLowerCase()));
  return <section className="list-panel" style={{ marginTop: 24, padding: 16 }}>
    <h3>Saved assistant answers</h3>
    <p>Save answers you want to revisit. Saved answers are not used as conversation context.</p>
    {writable && current && <Button variant="outline" disabled={busy} onClick={() => run(async () => {
      const value = historyInput.parse(current);
      if (managed) setEntries([await json<HistoryEntry>("/api/assistant/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }), ...entries]);
      else { const now = new Date().toISOString(); setLocal([{ ...value, id: crypto.randomUUID(), created: now, updated: now }, ...entries]); }
      setStatus("Answer saved.");
    })}>Save answer</Button>}
    <label className="editor" style={{ marginTop: 12 }}>Search saved answers<input value={search} onChange={(e) => setSearch(e.target.value)} /></label>
    {status && <p role="status">{status}</p>}
    {!filtered.length && <p>No saved answers found.</p>}
    {filtered.map((entry) => <div key={entry.id} className="reminder-row">
      {editing === entry.id ? <form className="editor" onSubmit={(event) => { event.preventDefault(); void run(async () => {
        const nextTitle = historyTitle.parse(title);
        if (managed) { const updated = await json<HistoryEntry>(`/api/assistant/history/${entry.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: nextTitle }) }); setEntries(entries.map((item) => item.id === entry.id ? updated : item)); }
        else setLocal(entries.map((item) => item.id === entry.id ? { ...item, title: nextTitle, updated: new Date().toISOString() } : item));
        setEditing(null);
      }); }}><label>Title<input required maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} /></label><Button disabled={busy}>Save title</Button><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button></form> : <>
        <button className="reminder-copy" onClick={() => open(entry)}><strong>{entry.title}</strong><small>{new Date(entry.created).toLocaleDateString()}</small></button>
        {writable && <div className="snooze-actions"><button disabled={busy} onClick={() => { setTitle(entry.title); setEditing(entry.id); }}>Rename</button>
          {confirm === entry.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) { await json(`/api/assistant/history/${entry.id}`, { method: "DELETE" }); setEntries(entries.filter((item) => item.id !== entry.id)); } else setLocal(entries.filter((item) => item.id !== entry.id)); setConfirm(null); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(entry.id)}>Delete</button>}</div>}
      </>}
    </div>)}
  </section>;
}
