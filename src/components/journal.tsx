"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceJournal, deviceSaveJournal, deviceRemoveJournal } from "@/lib/client/device-journal";
import { journalInput, type JournalEntry } from "@/lib/journal";
import { message } from "./dialogs";
import { Button } from "./ui/button";
import { JournalCalendar } from "./journal-calendar";
import { JournalTags } from "./journal-tags";
import { BasicMarkdown } from "./basic-markdown";
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
export function Journal({ managed, writable }: { managed: boolean; writable: boolean }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [tagEntry, setTagEntry] = useState<string | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [tag, setTag] = useState(""), [mood, setMood] = useState(""), [query, setQuery] = useState(""), [items, setItems] = useState<JournalEntry[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [reload, setReload] = useState(0), [shown, setShown] = useState<string | null>(null);
  const [editing, setEditing] = useState<JournalEntry | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setFailed(false); setStatus("");
    const timer = setTimeout(() => { (managed ? ((query.trim() || mood || tag.trim()) ? json<{ items: JournalEntry[]; nextPage: number | null }>("/api/journal/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: query.trim(), mood, tag: tag.trim(), page }), signal: controller.signal }) : json<{ items: JournalEntry[]; nextPage: number | null }>(`/api/journal?page=${page}`, { signal: controller.signal })) : deviceJournal(page, query, mood, tag)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setFailed(true); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); }, 250); return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [managed, page, query, mood, tag, reload]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); void run(async () => {
    const value = journalInput.parse({ title: data.get("title"), entry_date: data.get("entry_date"), content: data.get("content"), mood: data.get("mood") });
    if (managed) await json(editing ? `/api/journal/${editing.id}` : "/api/journal", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }); else await deviceSaveJournal(value, editing?.id);
    setEditing(null); setCreating(false); setShown(null); setTagEntry(null); setPage(0); setReload((n) => n + 1); setStatus("Journal entry saved.");
  }); }
  return <section className="list-panel" style={{ padding: 20 }}><h2>Journal</h2><p>{managed ? "Entries are private to your account but do not have a separate password or end-to-end encryption." : "Entries are stored unencrypted in this browser profile and are not synchronized."} Journal entries are not sent to the AI assistant by this feature. The optional Markdown preview supports headings, lists, bold, italics and code; HTML and links remain plain text.</p>
    <Button variant="outline" onClick={() => setShowCalendar((value) => !value)}>{showCalendar ? "Hide calendar" : "Show calendar"}</Button>{showCalendar && <JournalCalendar managed={managed} reload={reload} />}
    <label>Search entry titles and text<input value={query} maxLength={120} onChange={(event) => { setQuery(event.target.value); setPage(0); setItems([]); setNext(null); setShown(null); }} /></label>
    <label>Filter by mood<select value={mood} onChange={(event) => { setMood(event.target.value); setPage(0); setItems([]); setNext(null); setShown(null); }}><option value="">All moods</option><option value="great">Great</option><option value="good">Good</option><option value="neutral">Neutral</option><option value="low">Low</option><option value="difficult">Difficult</option></select></label>
    <label>Filter by exact tag (case-sensitive)<input value={tag} maxLength={40} onChange={(event) => { setTag(event.target.value); setPage(0); setItems([]); setNext(null); setShown(null); }} /></label>
    {status && <p role="status">{status}</p>}{loading && <p role="status">Loading journal…</p>}
    {writable && !failed && !creating && !editing && <Button disabled={loading} onClick={() => setCreating(true)}>Write an entry</Button>}
    {(creating || editing) && <form className="editor" key={editing?.id || "new"} onSubmit={submit}>
      <label>Title<input name="title" maxLength={150} required defaultValue={editing?.title || ""} /></label><label>Date<input name="entry_date" type="date" min="0001-01-01" required defaultValue={editing?.entry_date || today()} /></label><label>Mood (optional)<select name="mood" defaultValue={editing?.mood || ""}><option value="">Not specified</option><option value="great">Great</option><option value="good">Good</option><option value="neutral">Neutral</option><option value="low">Low</option><option value="difficult">Difficult</option></select></label><label>Entry<textarea name="content" rows={10} maxLength={20000} required defaultValue={editing?.content || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save entry"}</Button></footer>
    </form>}
    {!loading && !failed && !items.length && <p>No matching journal entries on this page.</p>}
    {items.map((item) => <article key={item.id} className="reminder-row"><div className="reminder-copy"><strong>{item.title}</strong><small>{item.entry_date}{item.mood && ` · ${item.mood}`}</small><button className="text-link" onClick={() => setShown(shown === item.id ? null : item.id)}>{shown === item.id ? "Hide entry" : "Read entry"}</button>{shown === item.id && <><button className="text-link" onClick={() => setPreview(preview === item.id ? null : item.id)}>{preview === item.id ? "Show plain text" : "Preview basic Markdown"}</button>{preview === item.id ? <BasicMarkdown text={item.content} /> : <p className="body-copy" style={{ whiteSpace: "pre-wrap" }}>{item.content}</p>}</>}<button className="text-link" onClick={() => setTagEntry(tagEntry === item.id ? null : item.id)}>{tagEntry === item.id ? "Hide tags" : "View tags"}</button>{tagEntry === item.id && <JournalTags entryId={item.id} managed={managed} writable={writable} onChange={() => setReload((n) => n + 1)} />}</div>{writable && <div className="snooze-actions"><button disabled={busy} onClick={() => { setCreating(false); setEditing(item); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/journal/${item.id}`, { method: "DELETE" }); else await deviceRemoveJournal(item.id); setConfirm(null); if (editing?.id === item.id) setEditing(null); setShown(null); setTagEntry(null); setPage(0); setReload((n) => n + 1); setStatus("Journal entry deleted."); })}>Confirm delete entry and tags</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
    <footer><Button variant="outline" disabled={loading || busy || page === 0} onClick={() => { setShown(null); setPage(page - 1); }}>Previous</Button>{next !== null && <Button variant="outline" disabled={loading || busy} onClick={() => { setShown(null); setPage(next); }}>Next</Button>}</footer>
  </section>;
}
