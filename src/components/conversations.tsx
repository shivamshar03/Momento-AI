"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import type { Conversation, ConversationTurn } from "@/lib/conversations";
import type { Memory } from "@/lib/memory";
import { message } from "./dialogs";
import { Button } from "./ui/button";
import { MemoryRows } from "./overview";

export function Conversations({ writable, items, openMemory }: { writable: boolean; items: Memory[]; openMemory: (id: string) => void }) {
  const [list, setList] = useState<Conversation[]>([]), [selected, setSelected] = useState<string | null>(null), [turns, setTurns] = useState<ConversationTurn[]>([]), [query, setQuery] = useState(""), [question, setQuestion] = useState(""), [title, setTitle] = useState(""), [rename, setRename] = useState(false), [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: query });
      json<Conversation[]>(`/api/conversations?${params}`, { signal: controller.signal })
        .then((v) => { if (!controller.signal.aborted) setList(v); })
        .catch((e) => { if (!controller.signal.aborted) setError(message(e)); });
    }, 250);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query]);
  async function run(fn: () => Promise<void>) { setBusy(true); setError(""); try { await fn(); } catch (e) { setError(message(e)); } finally { setBusy(false); } }
  const chosen = list.find((item) => item.id === selected);
  const matches = list;
  return <section className="list-panel" style={{ marginTop: 24, padding: 16 }}>
    <h3>Conversations</h3><p>Conversation messages are saved to your account. Up to eight previous exchanges are sent to your configured AI provider when you ask a follow-up.</p>
    {writable && <Button variant="outline" disabled={busy} onClick={() => run(async () => { const item = await json<Conversation>("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "New conversation" }) }); setList([item, ...list]); setSelected(item.id); setTurns([]); setRename(false); setConfirm(false); })}>New conversation</Button>}
    <label className="editor" style={{ marginTop: 12 }}>Search conversation titles and messages<input maxLength={120} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {error && <p role="alert">{error}</p>}
    {matches.map((item) => <div className="reminder-row" key={item.id}><button className="reminder-copy" disabled={busy} onClick={() => run(async () => { const data = await json<ConversationTurn[]>(`/api/conversations/${item.id}/turns`); setSelected(item.id); setTurns(data); setRename(false); setConfirm(false); })}><strong>{item.title}</strong><small>{new Date(item.updated).toLocaleDateString()}</small></button></div>)}
    {chosen && <div>
      <h4>{chosen.title}</h4>
      {writable && (rename ? <form className="editor" onSubmit={(event) => { event.preventDefault(); void run(async () => { const item = await json<Conversation>(`/api/conversations/${chosen.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) }); setList(list.map((v) => v.id === item.id ? item : v)); setRename(false); }); }}><label>Title<input required maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} /></label><Button disabled={busy}>Save title</Button><Button type="button" variant="outline" onClick={() => setRename(false)}>Cancel</Button></form> : <Button variant="outline" disabled={busy} onClick={() => { setTitle(chosen.title); setRename(true); }}>Rename</Button>)}
      {writable && (confirm ? <><Button disabled={busy} onClick={() => run(async () => { await json(`/api/conversations/${chosen.id}`, { method: "DELETE" }); setList(list.filter((v) => v.id !== chosen.id)); setSelected(null); setTurns([]); setConfirm(false); })}>Confirm delete</Button><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button></> : <Button variant="outline" disabled={busy} onClick={() => setConfirm(true)}>Delete conversation</Button>)}
      {turns.map((turn) => <div className="answer" key={turn.id}><small>Your question</small><h4>{turn.question}</h4><p>{turn.answer}</p><MemoryRows items={items.filter((item) => turn.source_ids.includes(item.id))} open={openMemory} /></div>)}
      {writable && <form className="editor" onSubmit={(event) => { event.preventDefault(); void run(async () => { const turn = await json<ConversationTurn>(`/api/conversations/${chosen.id}/turns`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) }); setTurns([...turns, turn]); setQuestion(""); }); }}><label>Follow-up question<input required maxLength={600} value={question} onChange={(event) => setQuestion(event.target.value)} /></label><Button disabled={busy || !question.trim()}>{busy ? "Working…" : "Send"}</Button></form>}
    </div>}
  </section>;
}
