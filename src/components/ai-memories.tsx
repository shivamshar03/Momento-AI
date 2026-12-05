"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { aiMemoryRequest, copyAiMemoryVersion, sensitiveMemoryWarnings, findMemoryConflicts, type AiMemory, type AiMemoryInput, type AiMemoryVersion } from "@/lib/ai-memory";
import { Button } from "./ui/button";
import { message } from "./dialogs";
import { deviceAiMemoryPage, deviceSaveAiMemory, deviceAiMemoryVersions, deviceRemoveAiMemory } from "@/lib/client/device-ai-memories";

export function AiMemories({ managed, writable, initialSuggestion, initialDraft }: { managed: boolean; writable: boolean; initialSuggestion?: string; initialDraft?: AiMemoryInput }) {
  const [page, setPage] = useState(0), [nextPage, setNextPage] = useState<number | null>(null), [limited, setLimited] = useState(false), [loading, setLoading] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null), [history, setHistory] = useState<AiMemoryVersion[]>([]);
  const [suggesting, setSuggesting] = useState(Boolean(initialSuggestion)), [suggestionText, setSuggestionText] = useState(initialSuggestion || ""), [draft, setDraft] = useState<AiMemoryInput | null>(initialDraft || null);
  const [preview, setPreview] = useState({ title: initialDraft?.title || "", content: initialDraft?.content || "", category: initialDraft?.category || "", provenance: initialDraft?.provenance || "" }), [approved, setApproved] = useState(false);
  const [items, setItems] = useState<AiMemory[]>([]), [query, setQuery] = useState(""), [editing, setEditing] = useState<AiMemory | null>(null), [creating, setCreating] = useState(Boolean(initialDraft)), [confirm, setConfirm] = useState<string | null>(null), [status, setStatus] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ q: query, page: String(page) });
      (managed ? json<{ items: AiMemory[]; nextPage: number | null; limited?: boolean }>(`/api/ai-memories?${params}`, { signal: controller.signal }) : deviceAiMemoryPage(query, page))
        .then((data) => { if (!controller.signal.aborted) { setItems((current) => page === 0 ? data.items : [...current, ...data.items]); setNextPage(data.nextPage); setLimited("limited" in data && data.limited === true); } })
        .catch((error) => { if (!controller.signal.aborted) setStatus(message(error)); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query, page, managed]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    void run(async () => {
      const body = aiMemoryRequest.parse({ title: data.get("title"), content: data.get("content"), category: data.get("category"), provenance: data.get("provenance"), confidence: data.get("confidence"), importance: Number(data.get("importance")), include_in_ai: data.has("include_in_ai"), sensitive_acknowledged: data.has("sensitive_acknowledged") });
      const saved = managed ? await json<AiMemory>(editing ? `/api/ai-memories/${editing.id}` : "/api/ai-memories", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) : await deviceSaveAiMemory(body, editing?.id);
      setItems([saved, ...items.filter((item) => item.id !== saved.id)]); setEditing(null); setCreating(false); setDraft(null); setStatus("Memory saved.");
    });
  }
  const initial = editing || draft;
  const matches = findMemoryConflicts(preview, items, editing?.id);
  const found = items.filter((item) => [item.title, item.content, item.category, item.provenance].some((field) => field.toLowerCase().includes(query.toLowerCase())));
  return <section className="list-panel" style={{ padding: 20 }}><h2>AI memory management</h2><p>{managed ? "Add memories yourself or request a suggestion to review. Nothing is saved automatically. AI access requires both the workspace preference and approval on each memory. Avoid sharing sensitive information unless you intend to send it to your AI provider." : "These memories stay in this browser. They are not sent to a provider. You can opt individual records into local assistant search and enable it in Preferences. Anyone using this browser profile can access them."}</p>
    {status && <p role="status">{status}</p>}
    {writable && !creating && !editing && <Button onClick={() => { setPreview({ title: "", content: "", category: "", provenance: "" }); setApproved(false); setDraft(null); setCreating(true); }}>Add AI memory</Button>}
    {managed && writable && !creating && !editing && <Button variant="outline" disabled={busy} onClick={() => setSuggesting(!suggesting)}>Suggest from text</Button>}
    {managed && writable && suggesting && !creating && !editing && <form className="editor" onSubmit={(event) => { event.preventDefault(); void run(async () => { const value = await json<AiMemoryInput>("/api/ai-memories/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: suggestionText }) }); setDraft(value); setPreview({ title: value.title, content: value.content, category: value.category, provenance: value.provenance }); setApproved(false); setCreating(true); setSuggesting(false); }); }}><p>This sends your text to your configured AI provider. Review sensitive information before submitting. Conversation responses are unverified and may be truncated to 12,000 characters. The suggestion is not saved automatically.</p><label>Text to analyze<textarea required maxLength={12000} rows={4} value={suggestionText} onChange={(event) => setSuggestionText(event.target.value)} /></label><Button disabled={busy || !suggestionText.trim()}>{busy ? "Preparing…" : "Prepare suggestion"}</Button></form>}
    {(creating || editing) && <form key={editing?.id || "new"} className="editor" onSubmit={submit} onChange={(event) => { const target = event.target; if (!(target instanceof HTMLInputElement) || target.name !== "sensitive_acknowledged") { const acknowledgment = event.currentTarget.elements.namedItem("sensitive_acknowledged"); if (acknowledgment instanceof HTMLInputElement) acknowledgment.checked = false; } const fields = new FormData(event.currentTarget); setPreview({ title: String(fields.get("title") || ""), content: String(fields.get("content") || ""), category: String(fields.get("category") || ""), provenance: String(fields.get("provenance") || "") }); setApproved(fields.has("include_in_ai")); }}>
      <label>Title<input name="title" required maxLength={150} defaultValue={initial?.title} /></label>
      <label>Memory<textarea name="content" required rows={4} maxLength={4000} defaultValue={initial?.content} /></label>
      <label>Category<input name="category" required maxLength={80} defaultValue={initial?.category || "Personal"} /></label>
      <label>Source or provenance<input name="provenance" required maxLength={500} defaultValue={initial?.provenance || "Entered by me"} /></label>
      <label>Confidence<select name="confidence" defaultValue={initial?.confidence || "uncertain"}><option value="verified">Verified by me</option><option value="inferred">Inferred</option><option value="uncertain">Uncertain</option></select></label>
      <label>Importance (1–5)<input name="importance" type="number" min={1} max={5} required defaultValue={initial?.importance || 3} /></label>
      <label className="check-option"><input name="include_in_ai" type="checkbox" defaultChecked={initial?.include_in_ai || false} /> {managed ? "I approve sending this memory to my AI provider when AI memory is enabled." : "I approve searching this memory in the local assistant when enabled in Preferences."}</label>
      {(matches.duplicates.length > 0 || matches.possibleConflicts.length > 0) && <div role="status">
        {matches.duplicates.length > 0 && <p>Possible duplicate content: {matches.duplicates.map((item) => item.title).join(", ")}.</p>}
        {matches.possibleConflicts.length > 0 && <p>Same title with different content: {matches.possibleConflicts.map((item) => item.title).join(", ")}. Review before saving; both versions can be kept.</p>}
        <small>These checks only cover the loaded memories and may miss related or conflicting information.</small>
      </div>}
      {approved && sensitiveMemoryWarnings(preview).length > 0 && <div><p role="alert">This memory may contain {sensitiveMemoryWarnings(preview).join(", ")}. These checks do not identify every kind of sensitive information. {managed ? "Review all content before sharing it." : "Review all content before allowing local search."}</p><label className="check-option"><input type="checkbox" name="sensitive_acknowledged" required /> {managed ? "I reviewed the sensitive information and explicitly approve sending it to my AI provider." : "I reviewed the sensitive information and explicitly approve local assistant search."}</label></div>}
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); setDraft(null); }}>Cancel</Button><Button disabled={busy}>Save memory</Button></footer>
    </form>}
    <label className="editor" style={{ marginTop: 16 }}>Search AI memories<input value={query} maxLength={120} onChange={(event) => { setQuery(event.target.value); setPage(0); setNextPage(null); setItems([]); }} /></label>
    {found.map((item) => <article className="reminder-row" key={item.id}><div className="reminder-copy"><strong>{item.title}</strong><small>{item.category} · {item.confidence} · Importance {item.importance} · {item.include_in_ai ? "Approved for AI" : "Not approved for AI"}</small><p>{item.content}</p><small>Source: {item.provenance}</small></div><div className="snooze-actions"><button disabled={busy} onClick={() => run(async () => { if (historyId === item.id) { setHistoryId(null); setHistory([]); return; } const versions = managed ? await json<AiMemoryVersion[]>(`/api/ai-memories/${item.id}/versions`) : await deviceAiMemoryVersions(item.id); setHistoryId(item.id); setHistory(versions); })}>{historyId === item.id ? "Hide history" : "History"}</button>{writable && <><button disabled={busy} onClick={() => { setCreating(false); setEditing(item); setPreview({ title: item.title, content: item.content, category: item.category, provenance: item.provenance }); setApproved(item.include_in_ai); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/ai-memories/${item.id}`, { method: "DELETE" }); else await deviceRemoveAiMemory(item.id); setItems(items.filter((entry) => entry.id !== item.id)); if (historyId === item.id) { setHistoryId(null); setHistory([]); } setConfirm(null); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</>}</div>{historyId === item.id && <div><h4>Earlier versions</h4><p>Historical values are not used for AI retrieval. Deleting the memory removes its history.</p>{history.length ? history.map((version) => <div key={version.id}><small>Changed {new Date(version.changed_at).toLocaleString()} · {version.confidence} · {version.category} · Importance {version.importance}</small><strong>{version.title}</strong><p>{version.content}</p><small>Source: {version.provenance} · {version.include_in_ai ? "Previously approved for AI" : "Not approved for AI"}</small>{writable && <button disabled={busy || creating || !!editing} onClick={() => { const value = copyAiMemoryVersion(version); setDraft(value); setPreview({ title: value.title, content: value.content, category: value.category, provenance: value.provenance }); setApproved(false); setCreating(true); setStatus("Earlier version copied to an unsaved new-memory draft above. AI approval is off; the current memory is unchanged."); }}>Copy as new draft</button>}</div>) : <p>No earlier versions are recorded.</p>}</div>}</article>)}
    {loading && <p role="status">Loading memories…</p>}
    {!loading && !found.length && <p>No AI memories found.</p>}
    {limited && <p role="status">Search is limited to the latest 200 memories until database migration 011 is applied.</p>}
    {nextPage !== null && <Button type="button" variant="outline" disabled={loading || busy} onClick={() => setPage(nextPage)}>Show more memories</Button>}
  </section>;
}
