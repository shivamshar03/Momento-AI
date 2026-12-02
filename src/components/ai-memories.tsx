"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { aiMemoryRequest, sensitiveMemoryWarnings, findMemoryConflicts, type AiMemory } from "@/lib/ai-memory";
import { Button } from "./ui/button";
import { message } from "./dialogs";

export function AiMemories({ writable }: { writable: boolean }) {
  const [preview, setPreview] = useState({ title: "", content: "", category: "", provenance: "" }), [approved, setApproved] = useState(false);
  const [items, setItems] = useState<AiMemory[]>([]), [query, setQuery] = useState(""), [editing, setEditing] = useState<AiMemory | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [status, setStatus] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; json<AiMemory[]>("/api/ai-memories").then((data) => { if (active) setItems(data); }).catch((error) => { if (active) setStatus(message(error)); }); return () => { active = false; }; }, []);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    void run(async () => {
      const body = aiMemoryRequest.parse({ title: data.get("title"), content: data.get("content"), category: data.get("category"), provenance: data.get("provenance"), confidence: data.get("confidence"), importance: Number(data.get("importance")), include_in_ai: data.has("include_in_ai"), sensitive_acknowledged: data.has("sensitive_acknowledged") });
      const saved = await json<AiMemory>(editing ? `/api/ai-memories/${editing.id}` : "/api/ai-memories", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setItems([saved, ...items.filter((item) => item.id !== saved.id)]); setEditing(null); setCreating(false); setStatus("Memory saved.");
    });
  }
  const matches = findMemoryConflicts(preview, items, editing?.id);
  const found = items.filter((item) => [item.title, item.content, item.category, item.provenance].some((field) => field.toLowerCase().includes(query.toLowerCase())));
  return <section className="list-panel" style={{ padding: 20 }}><h2>AI memory management</h2><p>Add memories yourself. Nothing is automatically extracted. AI access requires both the workspace preference and approval on each memory. Avoid sharing sensitive information unless you intend to send it to your AI provider.</p>
    {status && <p role="status">{status}</p>}
    {writable && !creating && !editing && <Button onClick={() => { setPreview({ title: "", content: "", category: "", provenance: "" }); setApproved(false); setCreating(true); }}>Add AI memory</Button>}
    {(creating || editing) && <form key={editing?.id || "new"} className="editor" onSubmit={submit} onChange={(event) => { const target = event.target; if (!(target instanceof HTMLInputElement) || target.name !== "sensitive_acknowledged") { const acknowledgment = event.currentTarget.elements.namedItem("sensitive_acknowledged"); if (acknowledgment instanceof HTMLInputElement) acknowledgment.checked = false; } const fields = new FormData(event.currentTarget); setPreview({ title: String(fields.get("title") || ""), content: String(fields.get("content") || ""), category: String(fields.get("category") || ""), provenance: String(fields.get("provenance") || "") }); setApproved(fields.has("include_in_ai")); }}>
      <label>Title<input name="title" required maxLength={150} defaultValue={editing?.title} /></label>
      <label>Memory<textarea name="content" required rows={4} maxLength={4000} defaultValue={editing?.content} /></label>
      <label>Category<input name="category" required maxLength={80} defaultValue={editing?.category || "Personal"} /></label>
      <label>Source or provenance<input name="provenance" required maxLength={500} defaultValue={editing?.provenance || "Entered by me"} /></label>
      <label>Confidence<select name="confidence" defaultValue={editing?.confidence || "uncertain"}><option value="verified">Verified by me</option><option value="inferred">Inferred</option><option value="uncertain">Uncertain</option></select></label>
      <label>Importance (1–5)<input name="importance" type="number" min={1} max={5} required defaultValue={editing?.importance || 3} /></label>
      <label className="check-option"><input name="include_in_ai" type="checkbox" defaultChecked={editing?.include_in_ai || false} /> I approve sending this memory to my AI provider when AI memory is enabled.</label>
      {(matches.duplicates.length > 0 || matches.possibleConflicts.length > 0) && <div role="status">
        {matches.duplicates.length > 0 && <p>Possible duplicate content: {matches.duplicates.map((item) => item.title).join(", ")}.</p>}
        {matches.possibleConflicts.length > 0 && <p>Same title with different content: {matches.possibleConflicts.map((item) => item.title).join(", ")}. Review before saving; both versions can be kept.</p>}
        <small>These checks only cover the loaded memories and may miss related or conflicting information.</small>
      </div>}
      {approved && sensitiveMemoryWarnings(preview).length > 0 && <div><p role="alert">This memory may contain {sensitiveMemoryWarnings(preview).join(", ")}. These checks do not identify every kind of sensitive information. Review all content before sharing it.</p><label className="check-option"><input type="checkbox" name="sensitive_acknowledged" required /> I reviewed the sensitive information and explicitly approve sending it to my AI provider.</label></div>}
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button><Button disabled={busy}>Save memory</Button></footer>
    </form>}
    <label className="editor" style={{ marginTop: 16 }}>Search AI memories<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {found.map((item) => <article className="reminder-row" key={item.id}><div className="reminder-copy"><strong>{item.title}</strong><small>{item.category} · {item.confidence} · Importance {item.importance} · {item.include_in_ai ? "Approved for AI" : "Not approved for AI"}</small><p>{item.content}</p><small>Source: {item.provenance}</small></div>{writable && <div className="snooze-actions"><button disabled={busy} onClick={() => { setCreating(false); setEditing(item); setPreview({ title: item.title, content: item.content, category: item.category, provenance: item.provenance }); setApproved(item.include_in_ai); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { await json(`/api/ai-memories/${item.id}`, { method: "DELETE" }); setItems(items.filter((entry) => entry.id !== item.id)); setConfirm(null); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
    {!found.length && <p>No AI memories found.</p>}
  </section>;
}
