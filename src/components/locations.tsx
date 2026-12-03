"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceLocations, deviceCreateLocation, deviceRenameLocation, deviceRemoveLocation } from "@/lib/client/device";
import { locationCreate, locationName, locationPaths, type Location } from "@/lib/locations";
import { Button } from "./ui/button";
import { message } from "./dialogs";

export function Locations({ managed, writable }: { managed: boolean; writable: boolean }) {
  const [items, setItems] = useState<Location[]>([]), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Location | null>(null), [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => { let active = true; (managed ? json<Location[]>("/api/locations") : deviceLocations()).then((rows) => { if (active) setItems(rows); }).catch((error) => { if (active) { setStatus(message(error)); setFailed(true); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [managed]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget, data = new FormData(form);
    void run(async () => { const value = locationCreate.parse({ name: data.get("name"), parent_id: data.get("parent_id") || null }); const item = managed ? await json<Location>("/api/locations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }) : await deviceCreateLocation(value); setItems((rows) => [...rows, item]); form.reset(); setStatus("Location added."); });
  }
  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editing) return; const raw = new FormData(event.currentTarget).get("name");
    void run(async () => { const name = locationName.parse(raw); const item = managed ? await json<Location>(`/api/locations/${editing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }) : await deviceRenameLocation(editing.id, name); setItems((rows) => rows.map((row) => row.id === item.id ? item : row)); setEditing(null); setStatus("Location renamed."); });
  }
  const paths = locationPaths(items);
  return <section className="list-panel" style={{ padding: 20 }}><h2>Locations</h2><p>Organize places inside other places, then copy a path into an item. Item locations are independent text: renaming or deleting a directory entry does not change items or their history. Parents cannot be changed after creation. The first 500 locations are shown.</p>
    {status && <p role="status">{status}</p>}{loading && <p role="status">Loading locations…</p>}
    {writable && !loading && !failed && items.length < 500 && <form className="editor" onSubmit={create}><label>Location name<input name="name" required maxLength={100} /></label><label>Inside<select name="parent_id" defaultValue=""><option value="">Top level</option>{paths.map((row) => <option key={row.id} value={row.id}>{row.path}</option>)}</select></label><Button disabled={busy}>Add location</Button></form>}
    {items.length >= 500 && <p>The directory displays up to 500 locations. Delete unused entries before adding more here.</p>}
    {editing && <form key={editing.id} className="editor" onSubmit={rename}><label>Rename location<input name="name" required maxLength={100} defaultValue={editing.name} /></label><footer><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy}>Save name</Button></footer></form>}
    {!loading && !items.length && <p>No saved locations yet.</p>}{paths.map((row) => <article key={row.id} className="reminder-row"><div className="reminder-copy"><strong>{row.path}</strong></div>{writable && <div className="snooze-actions"><button disabled={busy} onClick={() => setEditing(row)}>Rename</button>{confirm === row.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/locations/${row.id}`, { method: "DELETE" }); else await deviceRemoveLocation(row.id); setItems((rows) => rows.filter((item) => item.id !== row.id)); setConfirm(null); if (editing?.id === row.id) setEditing(null); setStatus("Location deleted."); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(row.id)}>Delete</button>}</div>}</article>)}
  </section>;
}
