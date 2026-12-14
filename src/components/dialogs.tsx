"use client";
import { nextReminderDraft } from "@/lib/reminder-draft";
import { reminderIcalendar } from "@/lib/reminder-ical";
import { FileTextCapture } from "./file-text-capture";
import { VoiceCapture } from "./voice-capture";
import { ReminderRecurrenceSettings } from "./reminder-recurrence";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useForm } from "react-hook-form";
import {
  X,
  Download,
  Pencil,
  Trash2,
  Pin,
  ExternalLink,
  Clock3,
  Paperclip,
  Search,
} from "lucide-react";
import {
  collections,
  kinds,
  inputSchema,
  searchMemories,
  fileLimit,
  type Collection,
  type Kind,
  type Memory,
  type Input,
} from "@/lib/memory";
import { useWorkspace, download, json } from "@/lib/client/workspace";
import { Button } from "./ui/button";
import { SemanticSearchChoice } from "./semantic-search-choice";
import { SearchJournalResults } from "./search-journal-results";
import { SearchTaskResults } from "./search-task-results";
import { devicePeopleSearch } from "@/lib/client/device-people";
import { searchCommands, searchResultIndex, searchTitleSegments, type SearchCommand } from "@/lib/search-presentation";
import { InventoryDetails } from "./inventory-details";
import { prepareCapture } from "@/lib/capture";
import { captureBatch } from "@/lib/capture-batch";
import { dueLabel, MemoryIcon, Tag } from "./visuals";
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";
export function Dialog({
  title,
  close,
  children,
  initialFocusRef,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    initialFocusRef?.current?.focus();
    return () => d?.close();
  }, [initialFocusRef]);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const box = ref.current.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            close();
        }
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={18} />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
type FormValues = {
  title: string;
  kind: Kind;
  collection: Collection;
  content: string;
  url: string;
  due: string;
};
function localTime(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function Editor({
  item,
  initialKind,
  collection,
  close,
  saved,
  draft,
  expectedUpdated,
}: {
  item?: Memory;
  draft?: Input;
  expectedUpdated?: string;
  initialKind: Kind;
  collection: Collection;
  close: () => void;
  saved: () => void;
}) {
  const save = useWorkspace((s) => s.save);
  const [file, setFile] = useState<File>(),
    [error, setError] = useState("");
  const {
    register,
    watch,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      title: draft?.title ?? item?.title ?? "",
      collection: draft?.collection ?? item?.collection ?? collection,
      kind: item?.kind || draft?.kind || initialKind,
      content: draft?.content ?? item?.content ?? "",
      url: draft?.url ?? item?.url ?? "",
      due: localTime(draft?.due ?? item?.due),
    },
  });
  const kind = watch("kind");
  const initialDue = draft?.due ?? item?.due;
  const submit = handleSubmit(async (v) => {
    setError("");
    try {
      const result = inputSchema.safeParse({
        ...v,
        due:
          kind === "Reminder" && v.due ? (initialDue && v.due === localTime(initialDue) ? initialDue : new Date(v.due).toISOString()) : null,
        url: kind === "Link" ? v.url : "",
        done: item?.done ?? false,
        pinned: item?.pinned ?? false,
      });
      if (!result.success) throw new Error(result.error.issues[0].message);
      if (kind === "File" && !item && !file)
        throw new Error("Attach a file to save this memory.");
      if (file && file.size > fileLimit)
        throw new Error("Choose a file under 4 MB.");
      await save(result.data, item?.id, kind === "File" ? file : undefined, expectedUpdated);
      saved();
    } catch (e) {
      setError(message(e));
    }
  });
  return (
    <Dialog
      title={
        item
          ? "Edit memory"
          : kind === "Reminder"
            ? "New reminder"
            : "New memory"
      }
      close={() => {
        if (!isSubmitting) close();
      }}
    >
      <form onSubmit={submit} className="editor">
        {expectedUpdated && <p>These are suggested changes. Review every field and save only if they are correct.</p>}
        <div className="field-pair">
          <label>
            Type
            <select {...register("kind")} disabled={Boolean(item)}>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Collection
            <select {...register("collection")}>
              {collections.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Title
          <input
            {...register("title")}
            autoFocus
            required
            maxLength={150}
            placeholder="Give it a name"
          />
        </label>
        {kind === "Link" && (
          <label>
            Link
            <input
              type="url"
              {...register("url")}
              required
              placeholder="https://…"
            />
          </label>
        )}
        {kind === "Reminder" && (
          <label>
            Remind me on
            <input type="datetime-local" {...register("due")} required />
          </label>
        )}
        {kind === "File" &&
          (item ? (
            <p className="attachment">
              <Paperclip size={16} />
              {item.filename}
            </p>
          ) : (
            <label>
              Attachment{" "}
              <input
                type="file"
                required
                onChange={(e) => setFile(e.target.files?.[0])}
              />
              <small>Up to 4 MB</small>
            </label>
          ))}
        <label>
          {kind === "Item" ? "Location and details" : "Notes"}
          <textarea
            {...register("content")}
            maxLength={24000}
            rows={4}
            placeholder={
              kind === "Item"
                ? "Where did you put it?"
                : "Add the details you want to remember…"
            }
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <footer>
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button disabled={isSubmitting}>
            {isSubmitting
              ? "Saving…"
              : "Save " + (kind === "Reminder" ? "reminder" : "memory")}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
export function QuickCapture({ collection, close, review, saved }: { collection: Collection; close: () => void; review: (draft: Input) => void; saved: () => void }) {
  const { managed, access } = useWorkspace();
  const textRef = useRef("");
  const [voiceListening, setVoiceListening] = useState(false);
  const [text, setText] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [records, setRecords] = useState<Input[] | null>(null), [ambiguous, setAmbiguous] = useState(false);
  function change(index: number, patch: Partial<Input>) { setRecords((current) => current && current.map((item, i) => i === index ? { ...item, ...patch } : item)); }
  async function extract() {
    setError(""); setBusy(true);
    try {
      const result = await json<{ records: Input[] }>("/api/capture/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
      setRecords(captureBatch.parse(result.records));
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  async function confirm() {
    setError("");
    let valid: Input[];
    try { valid = captureBatch.parse(records); } catch (e) { setError(message(e)); return; }
    setBusy(true);
    try {
      const added = await json<Memory[]>("/api/capture/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(valid) });
      useWorkspace.setState((state) => ({ items: [...added, ...state.items] }));
      saved();
    } catch (e) {
      // A failed connection can occur after the transaction committed. Do not
      // offer a blind retry that might create duplicates.
      setAmbiguous(true);
      void useWorkspace.getState().load(true).catch(() => {});
      setError(message(e) + " Check your workspace before trying again; the request may have completed.");
    } finally { setBusy(false); }
  }
  return <Dialog title={records ? "Review AI capture" : "Quick capture"} close={() => { if (!busy) close(); }}>
    {records ? <div className="editor">
      <p>AI suggestions can be wrong. Edit or remove any records, check dates and sensitive information, then explicitly save.</p>
      {records.map((item, index) => <fieldset key={index} disabled={busy} className="editor">
        <strong>Record {index + 1}</strong>
        <label>Title<input required maxLength={150} value={item.title} onChange={(event) => change(index, { title: event.target.value })} /></label>
        <label>Type<select value={item.kind} onChange={(event) => change(index, { kind: event.target.value as Kind, due: null, url: "" })}>{["Note", "Item", "Link", "Reminder"].map((kind) => <option key={kind}>{kind}</option>)}</select></label>
        <label>Collection<select value={item.collection} onChange={(event) => change(index, { collection: event.target.value as Collection })}>{collections.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>Details<textarea rows={3} maxLength={24000} value={item.content} onChange={(event) => change(index, { content: event.target.value })} /></label>
        {item.kind === "Link" && <label>Link<input type="url" value={item.url} onChange={(event) => change(index, { url: event.target.value })} /></label>}
        {item.kind === "Reminder" && <label>Remind me on<input type="datetime-local" value={localTime(item.due)} onChange={(event) => change(index, { due: event.target.value ? new Date(event.target.value).toISOString() : null })} /></label>}
        <Button type="button" variant="outline" onClick={() => setRecords(records.filter((_, i) => i !== index))}>Remove record</Button>
      </fieldset>)}
      {error && <p role="alert" className="error">{error}</p>}
      <footer><Button type="button" variant="outline" disabled={busy} onClick={close}>Close</Button><Button type="button" disabled={busy || ambiguous || !records.length} onClick={confirm}>{busy ? "Saving…" : `Save ${records.length} record${records.length === 1 ? "" : "s"}`}</Button></footer>
    </div> : <form className="editor" onSubmit={(event) => { event.preventDefault(); if (busy || voiceListening) return; try { review(prepareCapture(text, collection)); } catch (e) { setError(message(e)); } }}>
      <p>Paste or type a note or link. Review and edit it before saving.</p>
      <label>What would you like to remember?<textarea autoFocus required maxLength={24000} rows={6} value={text} onChange={(event) => { textRef.current = event.target.value; setText(event.target.value); }} /></label>
      <VoiceCapture disabled={busy} onListeningChange={setVoiceListening} append={(transcript) => { const next = `${textRef.current}${textRef.current.trim() ? " " : ""}${transcript}`; if (next.length > 24000) { setError("Transcript was not added: capture text exceeds 24,000 characters."); return false; } setError(""); textRef.current = next; setText(next); return true; }} />
      {managed && access.ai && <><p>AI preview sends this text to your configured AI provider. Do not submit sensitive information unless you intend to share it.</p><Button type="button" variant="outline" disabled={busy || voiceListening || !text.trim()} onClick={extract}>{busy ? "Preparing…" : "Prepare AI preview"}</Button></>}
      {error && <p role="alert" className="error">{error}</p>}
      <footer><Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button><Button disabled={busy || voiceListening}>Review manual draft</Button></footer>
    </form>}
  </Dialog>;
}
export function Detail({
  id,
  close,
  edit,
  report,
  reviewReminder,
  reviewNote,
}: {
  id: string;
  close: () => void;
  edit: (m: Memory) => void;
  report: (s: string) => void;
  reviewReminder: (draft: Input) => void;
  reviewNote: (draft: Input) => void;
}) {
  const { items, save, remove, managed, access } = useWorkspace();
  const item = items.find((m) => m.id === id);
  const [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (!item) return null;
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog title={item.kind + " details"} close={close}>
      <div className="detail">
        <div className="detail-meta">
          <MemoryIcon kind={item.kind} />
          <Tag name={item.collection} />
        </div>
        <h3>{item.title}</h3>
        {item.due && (
          <p className="attachment">
            <Clock3 size={16} />
            {dueLabel(item.due)}
            {item.done ? " · Completed" : ""}
          </p>
        )}
        <p className="body-copy">{item.content}</p>
        {item.url && /^https?:\/\//i.test(item.url) && (
          <a
            className="linked"
            target="_blank"
            rel="noreferrer"
            href={item.url}
          >
            {item.url}
            <ExternalLink size={14} />
          </a>
        )}
        {item.filename && (
          <Button
            variant="outline"
            onClick={() => run(() => download(item, managed))}
          >
            <Download size={16} />
            {item.filename}
          </Button>
        )}
        {item.kind === "File" && access.writable && <FileTextCapture item={item} managed={managed} review={reviewNote} />}
        {item.kind === "Item" && <InventoryDetails item={item} managed={managed} writable={access.writable} reviewReminder={reviewReminder} />}
        {item.kind === "Reminder" && <ReminderRecurrenceSettings id={item.id} managed={managed} writable={access.writable} done={item.done} />}
        {item.kind === "Reminder" && item.due && <section><p>Export creates a separate calendar event with this title, notes and due time. It does not sync changes or include an alarm; your calendar may apply its own defaults.</p><Button variant="outline" onClick={() => run(async () => { const url = URL.createObjectURL(new Blob([reminderIcalendar(item)], { type: "text/calendar;charset=utf-8" })), anchor = document.createElement("a"); anchor.href = url; anchor.download = "momento-reminder.ics"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); })}>Export calendar event</Button></section>}
        {item.kind === "Reminder" && item.due && access.writable && <section><p>Prepare a separate one-time reminder from this reminder’s current due time, using your device time zone. Snoozing changes that time. Review and save the draft; it will not repeat automatically.</p><Button variant="outline" onClick={() => { const draft = nextReminderDraft(item, 1); if (draft) reviewReminder(draft); else setError("Could not prepare the next reminder."); }}>Prepare for next day</Button><Button variant="outline" onClick={() => { const draft = nextReminderDraft(item, 7); if (draft) reviewReminder(draft); else setError("Could not prepare the next reminder."); }}>Prepare for next week</Button></section>}
        <small>
          Saved{" "}
          {new Date(item.created).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {access.writable &&
          (confirm ? (
            <div className="delete-confirm">
              <p>
                Delete this memory{item.filename ? " and its attachment" : ""}?
              </p>
              <Button variant="outline" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await remove(id);
                    close();
                    report("Memory deleted");
                  })
                }
              >
                Delete
              </Button>
            </div>
          ) : (
            <footer>
              <Button
                disabled={busy}
                variant="ghost"
                size="icon"
                aria-label="Delete memory"
                onClick={() => setConfirm(true)}
              >
                <Trash2 size={17} />
              </Button>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() =>
                  run(() => save({ ...item, pinned: !item.pinned }, id))
                }
              >
                <Pin size={15} />
                {item.pinned ? "Unpin" : "Pin"}
              </Button>
              <Button onClick={() => edit(item)}>
                <Pencil size={15} />
                Edit
              </Button>
            </footer>
          ))}
      </div>
    </Dialog>
  );
}
export function SearchDialog({
  close,
  select,
  selectPerson,
  selectTask,
  selectJournal,
  navigate,
  create,
  capture,
  recent,
  remember,
  clearRecent,
}: {
  close: () => void;
  select: (id: string) => void;
  selectPerson: (name: string) => void;
  selectTask: (title: string) => void;
  selectJournal: (title: string) => void;
  navigate: (view: string) => void;
  create: (kind: Kind) => void;
  capture: () => void;
  recent: string[];
  remember: (query: string) => void;
  clearRecent: () => void;
}) {
  const { items, managed, access, account } = useWorkspace();
  const peopleScope = managed ? (account?.userId ? `account:${account.userId}` : null) : "device";
  const resultsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [people, setPeople] = useState<{ id: string; name: string; relationship: string }[]>([]), [peopleOwner, setPeopleOwner] = useState<string | null>(null), [peoplePage, setPeoplePage] = useState(0), [peopleNext, setPeopleNext] = useState<number | null>(null), [peopleLoading, setPeopleLoading] = useState(false), [peopleError, setPeopleError] = useState(false), [peopleRetry, setPeopleRetry] = useState(0);
  const [q, setQ] = useState(""),
    [remote, setRemote] = useState<Memory[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [semantic, setSemantic] = useState(false),
    [kindFilter, setKindFilter] = useState(""),
    [collectionFilter, setCollectionFilter] = useState(""),
    [visible, setVisible] = useState(20),
    [page, setPage] = useState(0),
    [nextPage, setNextPage] = useState<number | null>(null);
  useEffect(() => {
    if (!q.trim() || !managed) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const body = { question: q, page, semantic, ...(kindFilter ? { kind: kindFilter } : {}), ...(collectionFilter ? { collection: collectionFilter } : {}) };
        const results = await json<{ items: Memory[]; nextPage: number | null }>("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
        if (!controller.signal.aborted) { setRemote((current) => page === 0 ? results.items : [...current, ...results.items]); setNextPage(results.nextPage); }
      } catch (e) {
        if (!controller.signal.aborted) setError(message(e));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, managed, kindFilter, collectionFilter, page, semantic]);
  useEffect(() => {
    setPeople([]); setPeopleOwner(null); setPeoplePage(0); setPeopleNext(null); setPeopleError(false); setPeopleLoading(false);
  }, [peopleScope]);
  useEffect(() => {
    const query = q.trim();
    if (!query || query.length > 120 || kindFilter || collectionFilter || !peopleScope) return;
    const controller = new AbortController();
    setPeopleLoading(true); setPeopleError(false);
    const timer = setTimeout(() => {
      (managed ? json<{ items: { id: string; name: string; relationship: string }[]; nextPage: number | null }>("/api/people/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, page: peoplePage }), signal: controller.signal }) : devicePeopleSearch(query, peoplePage))
        .then((result) => { if (!controller.signal.aborted) { setPeople((current) => peoplePage === 0 ? result.items : [...current, ...result.items]); setPeopleOwner(peopleScope); setPeopleNext(result.nextPage); } })
        .catch(() => { if (!controller.signal.aborted) setPeopleError(true); })
        .finally(() => { if (!controller.signal.aborted) setPeopleLoading(false); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q, managed, kindFilter, collectionFilter, peoplePage, peopleRetry, peopleScope]);
  const visiblePeople = peopleScope && peopleOwner === peopleScope ? people : [];
  const visiblePeopleNext = peopleScope && peopleOwner === peopleScope ? peopleNext : null;
  const found =
    managed && q.trim()
      ? remote
      : searchMemories(
          [...items].sort((a, b) => b.updated.localeCompare(a.updated)),
          q,
        );
  const filtered = found.filter((item) => (!kindFilter || item.kind === kindFilter) && (!collectionFilter || item.collection === collectionFilter));
  const commands = !kindFilter && !collectionFilter ? searchCommands(q, access) : [];
  function changeQuery(value: string) {
    setQ(value); setVisible(20); setPage(0); setNextPage(null); setRemote([]); setError(""); setPeople([]); setPeoplePage(0); setPeopleNext(null); setPeopleError(false); setPeopleLoading(false);
    setLoading(managed && Boolean(value.trim()));
  }
  const defaultCommandIds = ["overview", "tasks", "reminders", "people", "finance", "assistant"];
  const shownCommands = q.trim() ? commands : [...defaultCommandIds.flatMap((id) => commands.filter((command) => command.id === id)), ...commands.filter((command) => command.group === "Create")];
  function runCommand(command: SearchCommand) {
    if (command.view) navigate(command.view);
    else if (command.id === "note") create("Note");
    else if (command.id === "reminder") create("Reminder");
    else if (command.id === "capture") capture();
  }
  return (
    <Dialog title="Search workspace" close={close} initialFocusRef={searchInputRef}>
      <div className="search-field" onKeyDown={(event) => {
        if (event.key !== "ArrowDown") return;
        const first = resultsRef.current?.querySelector<HTMLButtonElement>("button[data-search-result]");
        if (first) { event.preventDefault(); first.focus(); }
      }}>
        <Search size={18} />
        <input
          autoFocus
          ref={searchInputRef}
          aria-label="Search workspace"
          value={q}
          maxLength={600}
          onChange={(e) => changeQuery(e.target.value)}
          placeholder="Search your workspace…"
        />
      </div>
      <div className="editor field-pair">
        <label>Type<select value={kindFilter} onChange={(event) => { setKindFilter(event.target.value); setPeople([]); setPeoplePage(0); setPeopleNext(null); setPeopleLoading(false); setPeopleError(false); setRemote([]); setVisible(20); setPage(0); setNextPage(null); if (managed && q.trim()) setLoading(true); }}><option value="">All types</option>{kinds.map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label>
        <label>Collection<select value={collectionFilter} onChange={(event) => { setCollectionFilter(event.target.value); setPeople([]); setPeoplePage(0); setPeopleNext(null); setPeopleLoading(false); setPeopleError(false); setRemote([]); setVisible(20); setPage(0); setNextPage(null); if (managed && q.trim()) setLoading(true); }}><option value="">All collections</option>{collections.map((collection) => <option key={collection} value={collection}>{collection}</option>)}</select></label>
      </div>
      {managed && <SemanticSearchChoice enabled={semantic} onChange={(enabled) => { setSemantic(enabled); setRemote([]); setPage(0); setNextPage(null); setError(""); if (q.trim()) setLoading(true); }} />}
      <small>Use the up and down arrow keys to move between results.</small>
      <div className="search-results" ref={resultsRef} onKeyDown={(event) => {
        if (!(event.target instanceof HTMLButtonElement)) return;
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-search-result]"));
        const current = buttons.indexOf(event.target);
        if (current === 0 && event.key === "ArrowUp") { event.preventDefault(); searchInputRef.current?.focus(); return; }
        const next = searchResultIndex(current, event.key, buttons.length);
        if (next >= 0) { event.preventDefault(); buttons[next].focus(); }
      }}>
        {!q.trim() && recent.length > 0 && <div className="search-commands"><h3>Recent searches</h3><small>Kept in this tab until reload; only searches used to open a record are listed.</small>{recent.map((query) => <button type="button" key={query} data-search-result onClick={() => { changeQuery(query); searchInputRef.current?.focus(); }}><span><strong>{query}</strong></span></button>)}<button type="button" className="text-link" onClick={() => { clearRecent(); searchInputRef.current?.focus(); }}>Clear recent searches</button></div>}
        {commands.length > 0 && <div className="search-commands"><h3>Commands</h3>{shownCommands.map((command) => <button type="button" key={command.id} data-search-result onClick={() => runCommand(command)}><span><strong>{command.label}</strong><small>{command.group}</small></span></button>)}{!q.trim() && commands.length > shownCommands.length && <small>Type a destination or action to find more commands.</small>}</div>}
        {q.trim().length > 120 && !kindFilter && !collectionFilter && <p>People, task and journal title search accept up to 120 characters.</p>}
        {!!q.trim() && q.trim().length <= 120 && !kindFilter && !collectionFilter && <div className="search-people"><h3>People</h3>{peopleLoading && <p role="status">Searching people…</p>}{peopleError && <p role="alert">People search is unavailable. <button type="button" className="text-link" onClick={() => setPeopleRetry((value) => value + 1)}>Try again</button></p>}{!peopleScope && <p>People search requires an updated session. Refresh the workspace to try again.</p>}{peopleScope && !peopleLoading && !peopleError && !visiblePeople.length && <p>No people match.</p>}{visiblePeople.map((person) => <button type="button" key={person.id} data-search-result onClick={() => selectPerson(person.name)}><span><strong>{person.name}</strong><small>{person.relationship || "Person"} · Search in People</small></span></button>)}{visiblePeopleNext !== null && <Button type="button" variant="outline" disabled={peopleLoading} onClick={() => setPeoplePage(visiblePeopleNext)}>Show more people</Button>}</div>}
        {!!q.trim() && q.trim().length <= 120 && !kindFilter && !collectionFilter && <SearchTaskResults key={`${peopleScope}:${q.trim()}`} query={q.trim()} managed={managed} scope={peopleScope} select={selectTask} />}
        {!!q.trim() && q.trim().length <= 120 && !kindFilter && !collectionFilter && <SearchJournalResults key={`${peopleScope}:${q.trim()}`} query={q.trim()} managed={managed} scope={peopleScope} select={selectJournal} />}
        {error && <p className="error" role="alert">{error}</p>}
        {loading && q ? (
          <p role="status">Searching…</p>
        ) : error ? null : filtered.length ? (
          filtered.slice(0, managed && q.trim() ? undefined : visible).map((m) => (
            <button key={m.id} data-search-result onClick={() => { if (q.trim()) remember(q); select(m.id); }}>
              <MemoryIcon kind={m.kind} />
              <span>
                <strong>{searchTitleSegments(m.title, q).map((part, index) => part.match ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>)}</strong>
                {m.content && <small className="search-preview">{Array.from(m.content).slice(0, 120).join("")}{Array.from(m.content).length > 120 ? "…" : ""}</small>}
                <small>
                  {m.kind} · {m.collection} · Updated {new Date(m.updated).toLocaleDateString()}
                </small>
              </span>
            </button>
          ))
        ) : (
          <p>No memories match your search.</p>
        )}
      </div>
      {managed && q.trim() ? nextPage !== null && <Button variant="outline" disabled={loading} onClick={() => setPage(nextPage)}>Show more results</Button> : filtered.length > visible && <Button variant="outline" onClick={() => setVisible(visible + 20)}>Show more results</Button>}
      {managed && q.trim() && semantic && <small>Semantic matches appear first when available, followed by ranked text matches.</small>}
    </Dialog>
  );
}
