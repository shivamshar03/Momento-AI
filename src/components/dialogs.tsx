"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { prepareCapture } from "@/lib/capture";
import { dueLabel, MemoryIcon, Tag } from "./visuals";
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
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
}: {
  item?: Memory;
  draft?: Input;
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
      title: item?.title || draft?.title || "",
      collection: item?.collection || draft?.collection || collection,
      kind: item?.kind || draft?.kind || initialKind,
      content: item?.content || draft?.content || "",
      url: item?.url || draft?.url || "",
      due: localTime(item?.due),
    },
  });
  const kind = watch("kind");
  const submit = handleSubmit(async (v) => {
    setError("");
    try {
      const result = inputSchema.safeParse({
        ...v,
        due:
          kind === "Reminder" && v.due ? new Date(v.due).toISOString() : null,
        url: kind === "Link" ? v.url : "",
        done: item?.done ?? false,
        pinned: item?.pinned ?? false,
      });
      if (!result.success) throw new Error(result.error.issues[0].message);
      if (kind === "File" && !item && !file)
        throw new Error("Attach a file to save this memory.");
      if (file && file.size > fileLimit)
        throw new Error("Choose a file under 4 MB.");
      await save(result.data, item?.id, kind === "File" ? file : undefined);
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
export function QuickCapture({ collection, close, review }: { collection: Collection; close: () => void; review: (draft: Input) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return <Dialog title="Quick capture" close={close}>
    <form className="editor" onSubmit={(event) => {
      event.preventDefault();
      try { review(prepareCapture(text, collection)); }
      catch (e) { setError(message(e)); }
    }}>
      <p>Paste or type a note or link. Review and edit it before saving.</p>
      <label>What would you like to remember?
        <textarea autoFocus required maxLength={24000} rows={6} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <footer><Button type="button" variant="outline" onClick={close}>Cancel</Button><Button>Review draft</Button></footer>
    </form>
  </Dialog>;
}
export function Detail({
  id,
  close,
  edit,
  report,
}: {
  id: string;
  close: () => void;
  edit: (m: Memory) => void;
  report: (s: string) => void;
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
}: {
  close: () => void;
  select: (id: string) => void;
}) {
  const { items, managed } = useWorkspace();
  const [q, setQ] = useState(""),
    [remote, setRemote] = useState<Memory[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [kindFilter, setKindFilter] = useState(""),
    [collectionFilter, setCollectionFilter] = useState(""),
    [visible, setVisible] = useState(20);
  useEffect(() => {
    if (!q.trim() || !managed) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        if (kindFilter) params.set("kind", kindFilter);
        if (collectionFilter) params.set("collection", collectionFilter);
        const results = await json<Memory[]>("/api/search?" + params, { signal: controller.signal });
        if (!controller.signal.aborted) setRemote(results);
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
  }, [q, managed, kindFilter, collectionFilter]);
  const found =
    managed && q.trim()
      ? remote
      : searchMemories(
          [...items].sort((a, b) => b.updated.localeCompare(a.updated)),
          q,
        );
  const filtered = found.filter((item) => (!kindFilter || item.kind === kindFilter) && (!collectionFilter || item.collection === collectionFilter));
  return (
    <Dialog title="Search workspace" close={close}>
      <div className="search-field">
        <Search size={18} />
        <input
          autoFocus
          value={q}
          maxLength={600}
          onChange={(e) => {
            setQ(e.target.value);
            setVisible(20);
            setRemote([]);
            setError("");
            setLoading(managed && Boolean(e.target.value.trim()));
          }}
          placeholder="Search memories and reminders…"
        />
      </div>
      <div className="editor field-pair">
        <label>Type<select value={kindFilter} onChange={(event) => { setKindFilter(event.target.value); setRemote([]); setVisible(20); if (managed && q.trim()) setLoading(true); }}><option value="">All types</option>{kinds.map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label>
        <label>Collection<select value={collectionFilter} onChange={(event) => { setCollectionFilter(event.target.value); setRemote([]); setVisible(20); if (managed && q.trim()) setLoading(true); }}><option value="">All collections</option>{collections.map((collection) => <option key={collection} value={collection}>{collection}</option>)}</select></label>
      </div>
      <div className="search-results">
        {error && <p className="error">{error}</p>}
        {loading && q ? (
          <p>Searching…</p>
        ) : filtered.length ? (
          filtered.slice(0, visible).map((m) => (
            <button key={m.id} onClick={() => select(m.id)}>
              <MemoryIcon kind={m.kind} />
              <span>
                <strong>{m.title}</strong>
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
      {filtered.length > visible && <Button variant="outline" onClick={() => setVisible(visible + 20)}>Show more results</Button>}
      {managed && q.trim() && <small>Results are limited to the highest-ranked matches.</small>}
    </Dialog>
  );
}
