"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceJournalTags, deviceAddJournalTag, deviceRemoveJournalTag } from "@/lib/client/device-journal";
import { journalTagInput, type JournalTag } from "@/lib/journal";
import { message } from "./dialogs";
import { Button } from "./ui/button";
export function JournalTags({ entryId, managed, writable, onChange }: { entryId: string; managed: boolean; writable: boolean; onChange: () => void }) {
  const [items, setItems] = useState<JournalTag[]>([]), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState(""), [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => { let active = true; (managed ? json<JournalTag[]>(`/api/journal/${entryId}/tags`) : deviceJournalTags(entryId)).then((rows) => { if (active) setItems(rows); }).catch((error) => { if (active) { setStatus(message(error)); setFailed(true); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [entryId, managed]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = event.currentTarget, data = new FormData(form); void run(async () => { const value = journalTagInput.parse({ label: data.get("label") }); const item = managed ? await json<JournalTag>(`/api/journal/${entryId}/tags`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }) : await deviceAddJournalTag(entryId, value.label); setItems((rows) => [...rows, item].sort((a, b) => a.label.localeCompare(b.label))); form.reset(); setStatus("Tag added."); onChange(); }); }
  return <section><h4>Tags</h4><p>Tags are case-sensitive and can be used in the journal list filter. Up to 20 are shown; deleting an entry deletes its tags.</p>{status && <p role="status">{status}</p>}{loading && <p role="status">Loading tags…</p>}
    {writable && !loading && !failed && items.length < 20 && <form className="editor" onSubmit={submit}><label>New tag<input name="label" required maxLength={40} /></label><Button disabled={busy}>Add tag</Button></form>}
    {!loading && !failed && !items.length && <p>No tags yet.</p>}{items.map((item) => <div key={item.label}><span>{item.label}</span>{writable && (confirm === item.label ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/journal/${entryId}/tags`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: item.label }) }); else await deviceRemoveJournalTag(entryId, item.label); setItems((rows) => rows.filter((row) => row.label !== item.label)); setConfirm(null); setStatus("Tag removed."); onChange(); })}>Confirm remove tag</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.label)}>Remove tag</button>)}</div>)}
  </section>;
}
