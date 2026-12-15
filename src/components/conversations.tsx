"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { conversationMemoryText, selectedConversation, type Conversation, type ConversationTurn } from "@/lib/conversations";
import type { Memory, Input, AiUpdateProposal } from "@/lib/memory";
import type { AiMemoryInput } from "@/lib/ai-memory";
import { deviceApprovedPeople } from "@/lib/client/device-people";
import { deviceApprovedAiMemories } from "@/lib/client/device-ai-memories";
import { deviceConversations, deviceCreateConversation, deviceConversationTurns, deviceRenameConversation, deviceDeleteConversation, deviceAddTurn } from "@/lib/client/device-conversations";
import { message } from "./dialogs";
import { Button } from "./ui/button";
import { MemoryRows } from "./overview";
import { BasicMarkdown } from "./basic-markdown";

export function Conversations({ managed, writable, autoSuggest, aiMemoryEnabled, peopleAiEnabled, items, openMemory, reviewReminder, openAiMemories, openPeople, reviewDeletion, reviewUpdate, suggestMemory, reviewMemory }: { managed: boolean; writable: boolean; autoSuggest: boolean; aiMemoryEnabled: boolean; peopleAiEnabled: boolean; items: Memory[]; openMemory: (id: string) => void; reviewReminder: (draft: Input) => void; openAiMemories: () => void; openPeople: () => void; reviewDeletion: (id: string) => void; reviewUpdate: (proposal: AiUpdateProposal) => void; suggestMemory: (text: string) => void; reviewMemory: (draft: AiMemoryInput) => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [suggestions, setSuggestions] = useState<Record<string, AiMemoryInput>>({});
  const [list, setList] = useState<Conversation[]>([]), [selected, setSelected] = useState<string | null>(null), [turns, setTurns] = useState<ConversationTurn[]>([]), [query, setQuery] = useState(""), [question, setQuestion] = useState(""), [title, setTitle] = useState(""), [rename, setRename] = useState(false), [confirm, setConfirm] = useState(false), [page, setPage] = useState(0), [nextPage, setNextPage] = useState<number | null>(null), [limited, setLimited] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: query, page: String(page) });
      (managed ? json<{ items: Conversation[]; nextPage: number | null; limited?: boolean }>(`/api/conversations?${params}`, { signal: controller.signal }) : deviceConversations(query).then((items) => ({ items, nextPage: null })))
        .then((v) => { if (!controller.signal.aborted) { setList((current) => page === 0 ? v.items : [...current, ...v.items]); setNextPage(v.nextPage); setLimited("limited" in v && v.limited === true); } })
        .catch((e) => { if (!controller.signal.aborted) setError(message(e)); });
    }, 250);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query, managed, page]);
  async function run(fn: () => Promise<void>) { setBusy(true); setError(""); try { await fn(); } catch (e) { setError(message(e)); } finally { setBusy(false); } }
  const chosen = selectedConversation(list, selected, activeConversation);
  const matches = list;
  return <section className="list-panel conversation-panel">
    <h3>Conversations</h3><p>{managed ? "Conversation messages are saved to your account. Up to eight previous exchanges are sent to your configured AI provider when you ask a follow-up." : "Conversations stay in this browser. Answers use local keyword matching; no AI model is used."} Responses support basic Markdown; links and HTML remain text.</p>
    <div className="conversation-layout"><div className="conversation-sidebar">
    {writable && <Button variant="outline" disabled={busy} onClick={() => run(async () => { const item = managed ? await json<Conversation>("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "New conversation" }) }) : await deviceCreateConversation("New conversation"); setList([item, ...list]); setSelected(item.id); setActiveConversation(item); setTurns([]); setRename(false); setConfirm(false); })}>New conversation</Button>}
    <label className="editor" style={{ marginTop: 12 }}>Search conversation titles and messages<input maxLength={120} value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setNextPage(null); }} /></label>
    {error && <p role="alert">{error}</p>}
    {limited && <p role="status">Conversation results are limited until database migration 008 is applied.</p>}
    <div className="conversation-list">{matches.map((item) => <div className="reminder-row" key={item.id}><button className="reminder-copy" disabled={busy} aria-pressed={selected === item.id} onClick={() => run(async () => { const data = managed ? await json<ConversationTurn[]>(`/api/conversations/${item.id}/turns`) : await deviceConversationTurns(item.id); setSelected(item.id); setActiveConversation(item); setTurns(data); setRename(false); setConfirm(false); })}><strong>{item.title}</strong><small>{new Date(item.updated).toLocaleDateString()}</small></button></div>)}
    {managed && nextPage !== null && <Button type="button" variant="outline" disabled={busy} onClick={() => setPage(nextPage)}>Show more conversations</Button>}</div>
    </div><div className="conversation-main">
    {!chosen && <p className="conversation-empty">Select a conversation or start a new one.</p>}
    {chosen && <div>
      <h4>{chosen.title}</h4>
      {writable && (rename ? <form className="editor" onSubmit={(event) => { event.preventDefault(); void run(async () => { const item = managed ? await json<Conversation>(`/api/conversations/${chosen.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) }) : await deviceRenameConversation(chosen.id, title); setList(list.map((v) => v.id === item.id ? item : v)); setActiveConversation(item); setRename(false); }); }}><label>Title<input required maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} /></label><Button disabled={busy}>Save title</Button><Button type="button" variant="outline" onClick={() => setRename(false)}>Cancel</Button></form> : <Button variant="outline" disabled={busy} onClick={() => { setTitle(chosen.title); setRename(true); }}>Rename</Button>)}
      {writable && (confirm ? <><Button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/conversations/${chosen.id}`, { method: "DELETE" }); else await deviceDeleteConversation(chosen.id); setList(list.filter((v) => v.id !== chosen.id)); setSelected(null); setActiveConversation(null); setTurns([]); setConfirm(false); })}>Confirm delete</Button><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button></> : <Button variant="outline" disabled={busy} onClick={() => setConfirm(true)}>Delete conversation</Button>)}
      {turns.map((turn) => <div className="answer" key={turn.id}><small>Your question</small><h4 className="conversation-question">{turn.question}</h4><small>{managed ? "AI response" : "Local search response"}</small><BasicMarkdown text={turn.answer} /><button className="text-link" type="button" disabled={busy} onClick={() => { void run(async () => { if (!navigator.clipboard?.writeText) throw new Error("Copy is unavailable in this browser."); await navigator.clipboard.writeText(turn.answer); setCopied(turn.id); }); }}>Copy response</button>{copied === turn.id && <span role="status"> Copied.</span>}{!!turn.people_sources?.length && <p>{managed ? "People records supplied" : "People records used locally"}: {turn.people_sources.map((person) => person.name).join(", ")}. <button className="text-link" onClick={openPeople}>View People</button> (current names).</p>}{suggestions[turn.id] && <Button variant="outline" onClick={() => reviewMemory(suggestions[turn.id])}>Review suggested AI memory</Button>}{turn.people_source_history_available === false && <p role="status">People source history was not saved. Apply database migration 016 to record it for future turns.</p>}{turn.source_history_available === false && <p role="status">AI-memory source history was not saved. Apply database migration 009 to record it for future turns.</p>}{managed && writable && <Button variant="outline" onClick={() => suggestMemory(conversationMemoryText(turn))}>Suggest memory from exchange</Button>}{!!turn.ai_sources?.length && <p>AI memories supplied (current titles): {turn.ai_sources.map((source) => source.title).join(", ")}. <button className="text-link" onClick={openAiMemories}>Manage AI memories</button></p>}{writable && turn.ai_update_proposals?.map((proposal, index) => <Button key={index} variant="outline" onClick={() => reviewUpdate(proposal)}>Review unsaved update: {proposal.title}</Button>)}{writable && turn.ai_deletion_proposals?.map((proposal) => <Button key={proposal.id} variant="outline" onClick={() => reviewDeletion(proposal.id)}>Review deletion proposal: {proposal.title}</Button>)}{writable && turn.ai_proposals?.map((draft, index) => <Button key={index} variant="outline" onClick={() => reviewReminder(draft)}>Review unsaved reminder: {draft.title}</Button>)}<MemoryRows items={items.filter((item) => turn.source_ids.includes(item.id))} open={openMemory} /></div>)}
      {writable && <form className="editor" onSubmit={(event) => { event.preventDefault(); void run(async () => { const turn = managed ? await json<ConversationTurn>(`/api/conversations/${chosen.id}/turns`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) }) : await deviceAddTurn(chosen.id, question, items, aiMemoryEnabled ? await deviceApprovedAiMemories() : [], peopleAiEnabled ? await deviceApprovedPeople() : []); setTurns([...turns, turn]); setQuestion("");
        if (managed && autoSuggest) {
          try {
            const draft = await json<AiMemoryInput>("/api/ai-memories/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: conversationMemoryText(turn) }) });
            setSuggestions((current) => ({ ...current, [turn.id]: draft }));
          } catch (e) { setError("The answer was saved, but its optional memory suggestion failed: " + message(e)); }
        } }); }}><label>Follow-up question<textarea required rows={2} maxLength={600} value={question} onChange={(event) => setQuestion(event.target.value)} /></label><Button disabled={busy || !question.trim()}>{busy ? "Working…" : "Send"}</Button></form>}
    </div>}
    </div></div>
  </section>;
}
