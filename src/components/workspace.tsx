"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bell,
  CalendarDays,
  ChevronDown,
  Database,
  HardDrive,
  Layers3,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeft,
  Pin,
  Plus,
  Search,
  Settings2,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  collections,
  kinds,
  type Collection,
  type Kind,
  type Memory,
} from "@/lib/memory";
import { useWorkspace, ask, json } from "@/lib/client/workspace";
import { signIn, signOut } from "@/app/actions";
import { Brand, color } from "./visuals";
import Overview, { Empty, MemoryRows, ReminderRows } from "./overview";
import { Detail, Dialog, Editor, message, SearchDialog } from "./dialogs";
import { Button } from "./ui/button";

const navigation: [string, LucideIcon][] = [
  ["Overview", LayoutGrid],
  ["All memories", Layers3],
  ["Pinned", Pin],
  ["Reminders", Bell],
  ["Ask Memento", Sparkles],
];
const views = [...navigation.map(([label]) => label), ...collections];
const descriptions: Record<string, string> = {
  Overview: "A little clarity on everything you’ve saved.",
  "All memories": "Browse everything you’ve saved in your workspace.",
  Pinned: "The memories you want to keep close.",
  Reminders: "Keep track of what’s coming up.",
  "Ask Memento": "Find answers across your saved memories.",
};
type Overlay =
  | { type: "editor"; kind: Kind; item?: Memory }
  | { type: "detail"; id: string }
  | { type: "search" | "notifications" | "settings" }
  | null;
const sortDue = (a: Memory, b: Memory) =>
  (a.due || "").localeCompare(b.due || "");
function initialView() {
  try {
    const s = decodeURIComponent(window.location.hash.slice(1));
    return views.includes(s) ? s : "Overview";
  } catch {
    return "Overview";
  }
}
export default function Workspace({ managed }: { managed: boolean }) {
  const { items, load, save, name, ready, login } = useWorkspace();
  const [view, setView] = useState("Overview"),
    [overlay, setOverlay] = useState<Overlay>(null),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState(""),
    [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState("All"),
    [question, setQuestion] = useState(""),
    [prompt, setPrompt] = useState(""),
    [asking, setAsking] = useState(false),
    [answer, setAnswer] = useState<{
      answer: string;
      sources: Memory[];
    } | null>(null);
  const [now, setNow] = useState<Date | null>(null),
    [notifications, setNotifications] = useState<Memory[]>([]);
  const pending = useRef(false);
  const report = (s: string) => setToast(s);
  const reload = () => {
    setLoadError("");
    load(managed).catch((e) => setLoadError(message(e)));
  };
  useEffect(() => {
    reload();
    setNow(new Date());
    setView(initialView());
    const nav = () => {
      setView(initialView());
      setFilter("All");
      setMobile(false);
      setOverlay(null);
    };
    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlay({ type: "search" });
      }
      if (e.key === "Escape") setMobile(false);
    };
    window.addEventListener("hashchange", nav);
    window.addEventListener("keydown", shortcut);
    const focus = () => {
      load(managed).catch((e) => setLoadError(message(e)));
    };
    window.addEventListener("focus", focus);
    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => {
      window.removeEventListener("hashchange", nav);
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("focus", focus);
      clearInterval(tick);
    };
  }, [managed, load]);
  useEffect(() => {
    if (!managed || !ready || login) return;
    let active = true;
    const fetchInbox = () =>
      json<Memory[]>("/api/notifications")
        .then((v) => {
          if (active) setNotifications(v);
        })
        .catch((e) => {
          if (active) setToast(message(e));
        });
    fetchInbox();
    const timer = setInterval(fetchInbox, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [managed, ready, login, items]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const go = (value: string) => {
    window.location.hash = encodeURIComponent(value);
    setView(value);
    setMobile(false);
    setFilter("All");
    setOverlay(null);
  };
  const show = (id: string) => setOverlay({ type: "detail", id });
  const create = (kind: Kind = "Note") => setOverlay({ type: "editor", kind });
  const toggle = async (m: Memory) => {
    try {
      await save({ ...m, done: !m.done }, m.id);
      report(m.done ? "Reminder reopened" : "Reminder completed");
    } catch (e) {
      report(message(e));
    }
  };
  const askQuestion = async (q: string) => {
    go("Ask Memento");
    if (!q || pending.current) return;
    pending.current = true;
    setAsking(true);
    setQuestion(q);
    setPrompt("");
    setAnswer(null);
    try {
      setAnswer(await ask(q));
    } catch (e) {
      setAnswer({ answer: message(e), sources: [] });
    } finally {
      pending.current = false;
      setAsking(false);
    }
  };
  const due = managed
    ? notifications
    : items
        .filter(
          (m) =>
            m.kind === "Reminder" &&
            !m.done &&
            m.due &&
            now &&
            new Date(m.due) <= now,
        )
        .sort(sortDue);
  const all = items.filter((m) => m.kind !== "Reminder"),
    openReminders = items.filter((m) => m.kind === "Reminder" && !m.done);
  const filtered = (view === "Pinned" ? items : all)
    .filter(
      (m) =>
        (view !== "Pinned" || m.pinned) &&
        (!collections.includes(view as Collection) || m.collection === view) &&
        (filter === "All" || filter === m.kind),
    )
    .sort((a, b) => b.updated.localeCompare(a.updated));
  if (managed && !ready)
    return (
      <main className="account">
        <Brand />
        {loadError ? (
          <div role="alert" className="error">
            {loadError} <button onClick={reload}>Retry</button>
          </div>
        ) : (
          <p role="status">Opening your workspace…</p>
        )}
      </main>
    );
  if (managed && login) return <Account onSuccess={reload} />;
  return (
    <div className="app-shell">
      {mobile && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={"sidebar " + (mobile ? "opened" : "")}>
        <Brand />
        <div className="side-main">
          <div className="side-label">Workspace</div>
          <nav>
            {navigation.map(([label, Icon]) => (
              <button
                key={label}
                className={"nav-item " + (view === label ? "selected" : "")}
                onClick={() => go(label)}
                aria-current={view === label ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
                {label === "All memories" && <small>{all.length}</small>}
                {label === "Reminders" && openReminders.length > 0 && (
                  <small>{openReminders.length}</small>
                )}
              </button>
            ))}
          </nav>
          <div className="side-label collections-label">Collections</div>
          <nav>
            {collections.map((c) => (
              <button
                className={
                  "nav-item collection-link " + (view === c ? "selected" : "")
                }
                key={c}
                onClick={() => go(c)}
              >
                <i className={"dot " + color(c)} />
                {c}
              </button>
            ))}
          </nav>
        </div>
        <div className="sidebar-foot">
          <button
            className="nav-item"
            onClick={() => setOverlay({ type: "settings" })}
          >
            <Settings2 size={18} />
            Settings
          </button>
          <button
            className="profile"
            onClick={() => setOverlay({ type: "settings" })}
          >
            <span className="avatar">
              {managed ? name.slice(0, 1).toUpperCase() : <Layers3 size={20} />}
            </span>
            <span>
              <strong>{name}</strong>
              <small>
                {managed ? "Connected workspace" : "Local workspace"}
              </small>
            </span>
            <ChevronDown size={15} />
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="crumb">
            <PanelLeft size={17} className="desktop-only" />
            <button
              className="mobile-menu"
              onClick={() => setMobile(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <span className="slash">/</span>
            <strong>{view}</strong>
          </div>
          <div className="top-actions">
            <button
              className="search-trigger"
              onClick={() => setOverlay({ type: "search" })}
            >
              <Search size={15} />
              <span>Search workspace...</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className="top-divider" />
            <button
              className="bell-trigger"
              aria-label="Notifications"
              onClick={() => setOverlay({ type: "notifications" })}
            >
              <Bell size={18} />
              {due.length > 0 && <i />}
            </button>
          </div>
        </header>
        <main className="content">
          <div className="date-label">
            <CalendarDays size={14} />
            {now?.toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            }) || "Personal workspace"}
          </div>
          <div className="page-heading">
            <div>
              <h1>{view === "Overview" ? "Workspace overview" : view}</h1>
              <p>
                {descriptions[view] ||
                  "Memories in your " + view.toLowerCase() + " collection."}
              </p>
            </div>
            <Button
              onClick={() => create(view === "Reminders" ? "Reminder" : "Note")}
            >
              <Plus size={17} />
              New {view === "Reminders" ? "reminder" : "memory"}
            </Button>
          </div>
          {loadError ? (
            <div role="alert" className="error">
              {loadError} <button onClick={reload}>Try again</button>
            </div>
          ) : null}
          {view === "Overview" ? (
            <Overview
              items={items}
              go={go}
              open={show}
              onAsk={askQuestion}
              toggle={toggle}
              addReminder={() => create("Reminder")}
            />
          ) : view === "Reminders" ? (
            <section className="list-panel full-list">
              <div className="filter-bar">
                {["All", "Upcoming", "Completed"].map((f) => (
                  <button
                    key={f}
                    className={f === filter ? "chosen" : ""}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              {items.some(
                (m) =>
                  m.kind === "Reminder" &&
                  (filter === "All" ||
                    (filter === "Completed" ? m.done : !m.done)),
              ) ? (
                <ReminderRows
                  items={items
                    .filter(
                      (m) =>
                        m.kind === "Reminder" &&
                        (filter === "All" ||
                          (filter === "Completed" ? m.done : !m.done)),
                    )
                    .sort(
                      (a, b) =>
                        Number(a.done) - Number(b.done) || sortDue(a, b),
                    )}
                  toggle={toggle}
                  open={show}
                />
              ) : (
                <Empty text="No reminders here yet." />
              )}
            </section>
          ) : view === "Ask Memento" ? (
            <section className="assistant-view">
              <div className="ask-heading">
                <span>
                  <Sparkles size={22} />
                </span>
                <div>
                  <h2>Ask your memory.</h2>
                  <p>
                    {managed
                      ? "Search your connected workspace."
                      : "Search memories saved on this device."}
                  </p>
                </div>
              </div>
              <form
                className="ask-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  askQuestion(prompt.trim());
                }}
              >
                <input
                  aria-label="Your question"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  required
                  maxLength={600}
                  placeholder="What would you like to recall?"
                />
                <Button
                  disabled={asking || !prompt.trim()}
                  size="icon"
                  aria-label="Send question"
                >
                  <ArrowUp size={17} />
                </Button>
              </form>
              {!question && (
                <div className="suggestions">
                  {(managed
                    ? all.slice(0, 3).map((m) => m.title)
                    : [
                        "Where is my passport?",
                        "Website redesign notes",
                        "Weekend reading list",
                      ]
                  ).map((s, i) => (
                    <button key={i} onClick={() => askQuestion(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {question && (
                <div className="answer">
                  <small>Your question</small>
                  <h3>{question}</h3>
                  <p aria-live="polite">
                    {asking ? "Searching memories…" : answer?.answer}
                  </p>
                  {!!answer?.sources.length && (
                    <MemoryRows items={answer.sources} open={show} />
                  )}
                </div>
              )}
            </section>
          ) : (
            <section className="list-panel full-list">
              <div className="filter-bar">
                {[
                  "All",
                  ...kinds.filter((k) => k !== "Reminder" || view === "Pinned"),
                ].map((k) => (
                  <button
                    key={k}
                    className={k === filter ? "chosen" : ""}
                    onClick={() => setFilter(k)}
                  >
                    {k === "All" ? "All types" : k + "s"}
                  </button>
                ))}
              </div>
              {filtered.length ? (
                <MemoryRows items={filtered} open={show} />
              ) : (
                <Empty
                  text={
                    view === "Pinned"
                      ? "Pin a memory to find it here."
                      : "No memories in this view yet."
                  }
                />
              )}
            </section>
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button onClick={() => setToast("")} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
      {overlay?.type === "search" && (
        <SearchDialog close={() => setOverlay(null)} select={show} />
      )}
      {overlay?.type === "editor" && (
        <Editor
          item={overlay.item}
          initialKind={overlay.kind}
          collection={
            collections.includes(view as Collection)
              ? (view as Collection)
              : "Personal"
          }
          close={() => setOverlay(null)}
          saved={() => {
            setOverlay(null);
            report("Saved to your workspace");
          }}
        />
      )}
      {overlay?.type === "detail" && (
        <Detail
          id={overlay.id}
          close={() => setOverlay(null)}
          edit={(m) => setOverlay({ type: "editor", kind: m.kind, item: m })}
          report={report}
        />
      )}
      {overlay?.type === "notifications" && (
        <Dialog title="Notifications" close={() => setOverlay(null)}>
          {due.length ? (
            <ReminderRows items={due} toggle={toggle} open={show} />
          ) : (
            <Empty text="You have no reminders due." />
          )}
        </Dialog>
      )}
      {overlay?.type === "settings" && (
        <Dialog title="Workspace settings" close={() => setOverlay(null)}>
          <div className="settings-content">
            <span className="settings-icon">
              {managed ? <Database /> : <HardDrive />}
            </span>
            <h3>{managed ? "Connected workspace" : "Local workspace"}</h3>
            <p>
              {managed
                ? "Your memories and attachments are saved to your signed-in account."
                : "Your memories and files are stored in this browser on this device. Clearing site data removes this workspace."}
            </p>
            <div className="settings-row">
              <span>Memories</span>
              <strong>{all.length}</strong>
            </div>
            <div className="settings-row">
              <span>Open reminders</span>
              <strong>{openReminders.length}</strong>
            </div>
            {managed && (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await signOut();
                    window.location.reload();
                  } catch (e) {
                    report(message(e));
                  }
                }}
              >
                <LogOut size={16} />
                Sign out
              </Button>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
function Account({ onSuccess }: { onSuccess: () => void }) {
  const [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="account">
      <Brand />
      <section className="list-panel">
        <h1>{register ? "Create your workspace" : "Welcome back"}</h1>
        <form
          className="editor"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              const r = await signIn(
                register ? "register" : "login",
                String(f.get("email")),
                String(f.get("password")),
              );
              if (r.error) setError(r.error);
              else if (r.confirm)
                setError("Check your email to confirm your account.");
              else onSuccess();
            } catch (e) {
              setError(message(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={8}
              maxLength={256}
              autoComplete={register ? "new-password" : "current-password"}
              required
            />
          </label>
          {error && <p role="status">{error}</p>}
          <Button disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </Button>
        </form>
        <button
          className="text-link"
          onClick={() => {
            setRegister(!register);
            setError("");
          }}
        >
          {register ? "Sign in to an existing account" : "Create an account"}
        </button>
      </section>
    </main>
  );
}
