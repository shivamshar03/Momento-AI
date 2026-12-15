"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bell,
  CalendarDays,
  History,
  Network,
  ListChecks,
  ChevronDown,
  Shield,
  Layers3,
  Brain,
  Users,
  MapPin,
  Wallet,
  Repeat,
  Target,
  CheckCircle2,
  BookOpen,
  LayoutGrid,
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
  type Input,
  type AiUpdateProposal,
} from "@/lib/memory";
import { useWorkspace, ask, json } from "@/lib/client/workspace";
import { signIn, signOut, requestPasswordReset } from "@/app/actions";
import { Brand, color } from "./visuals";
import Overview, { Empty, MemoryRows, ReminderRows } from "./overview";
import { Detail, Dialog, Editor, message, SearchDialog, QuickCapture } from "./dialogs";
import { AccountSettings, useInstall } from "./account-settings";
import { AdminPanel } from "./admin-panel";
import { AssistantHistory } from "./assistant-history";
import { Conversations } from "./conversations";
import { AiMemories } from "./ai-memories";
import { People } from "./people";
import { Locations } from "./locations";
import { Finance } from "./finance";
import { Subscriptions } from "./subscriptions";
import { Goals } from "./goals";
import { Habits } from "./habits";
import { Journal } from "./journal";
import { ReminderCalendar } from "./reminder-calendar";
import { Timeline } from "./timeline";
import { MemoryGraph } from "./memory-graph";
import { Tasks } from "./tasks";
import type { TransactionInput } from "@/lib/finance";
import type { AiMemoryInput } from "@/lib/ai-memory";
import { Button } from "./ui/button";
import { navigationGroups, visibleNavigation } from "@/lib/navigation";
import { dashboardDay, dashboardGreeting } from "@/lib/dashboard";
import { boundedSearchTerm, recentForScope, rememberForScope } from "@/lib/search-presentation";

const navigation: [string, LucideIcon][] = [
  ["Overview", LayoutGrid],
  ["All memories", Layers3],
  ["Pinned", Pin],
  ["Reminders", Bell],
  ["Tasks", ListChecks],
  ["People", Users],
  ["Locations", MapPin],
  ["Finance", Wallet],
  ["Subscriptions", Repeat],
  ["Goals", Target],
  ["Habits", CheckCircle2],
  ["Journal", BookOpen],
  ["Timeline", History],
  ["Connections", Network],
  ["Ask Memento", Sparkles],
  ["AI memories", Brain],
];
const views = [...navigation.map(([label]) => label), ...collections];
const descriptions: Record<string, string> = {
  Overview: "A little clarity on everything you’ve saved.",
  "All memories": "Browse everything you’ve saved in your workspace.",
  Pinned: "The memories you want to keep close.",
  Reminders: "Keep track of what’s coming up.",
  Tasks: "Organize work and track progress.",
  People: "Keep important contact details in one place.",
  Locations: "Organize the places where you keep things.",
  Finance: "Keep track of income and spending.",
  Subscriptions: "Keep track of services and renewals.",
  Goals: "Make progress toward what matters to you.",
  Habits: "Build a record of daily routines.",
  Journal: "Keep a record of your thoughts.",
  Timeline: "Browse when workspace memories were created.",
  Connections: "Explore workspace collection membership.",
  "Ask Memento": "Find answers across your saved memories.",
  "AI memories": "Manage what the assistant may remember.",
};
type Overlay =
  | { type: "editor"; kind: Kind; item?: Memory; draft?: Input; expectedUpdated?: string }
  | { type: "detail"; id: string }
  | { type: "search" | "notifications" | "settings" | "admin" | "capture" }
  | null;
const sortDue = (a: Memory, b: Memory) =>
  (a.due || "").localeCompare(b.due || "");
function initialView(home: string = "Overview") {
  try {
    const s = decodeURIComponent(window.location.hash.slice(1));
    return views.includes(s) ? s : home;
  } catch {
    return "Overview";
  }
}
export default function Workspace({ managed }: { managed: boolean }) {
  const {
    items,
    account,
    load,
    save,
    name,
    ready,
    login,
    loading,
    preferences,
    access,
  } = useWorkspace();
  const install = useInstall();
  const [recentSearches, setRecentSearches] = useState<{ scope: string; entries: string[] } | null>(null);
  const recentScope = managed ? (account?.userId ? `account:${account.userId}` : null) : "device";
  useEffect(() => { setRecentSearches((current) => current && current.scope !== recentScope ? null : current); }, [recentScope]);
  const [peopleSearch, setPeopleSearch] = useState<{ scope: string; query: string } | null>(null);
  useEffect(() => { setPeopleSearch((current) => current && current.scope !== recentScope ? null : current); }, [recentScope]);
  const [taskSearch, setTaskSearch] = useState<{ scope: string; query: string } | null>(null);
  useEffect(() => { setTaskSearch((current) => current && current.scope !== recentScope ? null : current); }, [recentScope]);
  const [journalSearch, setJournalSearch] = useState<{ scope: string; query: string } | null>(null);
  useEffect(() => { setJournalSearch((current) => current && current.scope !== recentScope ? null : current); }, [recentScope]);
  const [goalSelection, setGoalSelection] = useState<{ scope: string; id: string } | null>(null);
  useEffect(() => { setGoalSelection((current) => current && current.scope !== recentScope ? null : current); }, [recentScope]);
  const [habitSelection, setHabitSelection] = useState<{ scope: string; id: string } | null>(null);
  useEffect(() => { setHabitSelection((current) => current && current.scope !== recentScope ? null : current); }, [recentScope]);
  const [financeDraft, setFinanceDraft] = useState<TransactionInput | undefined>();
  const [memorySuggestion, setMemorySuggestion] = useState<string | undefined>();
  const [memoryDraft, setMemoryDraft] = useState<AiMemoryInput | undefined>();
  const [view, setView] = useState("Overview"),
    [overlay, setOverlay] = useState<Overlay>(null),
    [mobile, setMobile] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [toast, setToast] = useState(""),
    [loadError, setLoadError] = useState(""),
    [requestId, setRequestId] = useState("");
  const [showReminderCalendar, setShowReminderCalendar] = useState(false);
  const [filter, setFilter] = useState("All"),
    [question, setQuestion] = useState(""),
    [prompt, setPrompt] = useState(""),
    [asking, setAsking] = useState(false),
    [answerSucceeded, setAnswerSucceeded] = useState(false),
    [answer, setAnswer] = useState<{
      answer: string;
      sources: Memory[];
      aiSources?: { id: string; title: string }[];
      aiProposals?: Input[];
      aiUpdateProposals?: AiUpdateProposal[];
      peopleSources?: { id: string; name: string }[];
      aiDeletionProposals?: { id: string; title: string; kind: string }[];
    } | null>(null);
  const [now, setNow] = useState<Date | null>(null),
    [notifications, setNotifications] = useState<Memory[]>([]);
  const pending = useRef(false);
  const mobileReturnFocus = useRef<HTMLElement | null>(null);
  const openMobileNavigation = () => {
    mobileReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMobile(true);
  };
  useEffect(() => {
    if (!mobile) return;
    document.querySelector<HTMLButtonElement>("#workspace-navigation .nav-item")?.focus();
    const resize = () => { if (window.innerWidth > 730) setMobile(false); };
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); mobileReturnFocus.current?.focus(); };
  }, [mobile]);
  const report = (s: string) => setToast(s);
  const reload = () => {
    setLoadError("");
    setRequestId("");
    load(managed).catch((e) => {
      setLoadError(message(e));
      setRequestId(e.requestId || "");
    });
  };
  useEffect(() => {
    reload();
    setNow(new Date());
    const nav = () => {
      setView(initialView(useWorkspace.getState().preferences.home));
      setFilter("All");
      setMobile(false);
      setOverlay(null);
    };
    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlay((current) => current ?? { type: "search" });
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "k" && useWorkspace.getState().access.writable && useWorkspace.getState().ready && !useWorkspace.getState().login) {
        e.preventDefault();
        setOverlay((current) => current ?? { type: "capture" });
      }
      if (e.key === "Escape") setMobile(false);
    };
    window.addEventListener("hashchange", nav);
    window.addEventListener("keydown", shortcut);
    const focus = () => {
      load(managed)
        .then(() => {
          setLoadError("");
          setRequestId("");
        })
        .catch((e) => {
          setLoadError(message(e));
          setRequestId(e.requestId || "");
        });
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
    if (ready) setView(initialView(useWorkspace.getState().preferences.home));
  }, [ready, login]);
  useEffect(() => {
    if (!ready || login) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("reminder");
    if (!id) return;
    const item = items.find((m) => m.id === id && m.kind === "Reminder");
    if (item) setOverlay({ type: "detail", id });
    if (params.has("snoozeFailed") || params.has("actionFailed")) setToast("Could not complete the notification action. Please try again in the app.");
    params.delete("reminder"); params.delete("snoozeFailed"); params.delete("actionFailed");
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : "") + window.location.hash);
  }, [ready, login, items]);
  useEffect(() => { if (view !== "Finance") setFinanceDraft(undefined); }, [view]);
  useEffect(() => {
    if (view === "AI memories") { setMemorySuggestion(undefined); setMemoryDraft(undefined); }
  }, [view]);
  useEffect(() => {
    if (view === "Ask Memento" && !access.ai) setView("Overview");
  }, [access.ai, view]);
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
    if (value === "Goals") setGoalSelection(null);
    if (value === "Habits") setHabitSelection(null);
    window.location.hash = encodeURIComponent(value);
    setView(value);
    setMobile(false);
    setFilter("All");
    setOverlay(null);
  };
  const show = (id: string) => setOverlay({ type: "detail", id });
  const create = (kind: Kind = "Note") => setOverlay({ type: "editor", kind });
  const reviewUpdate = (proposal: AiUpdateProposal) => {
    const current = useWorkspace.getState().items.find((item) => item.id === proposal.id);
    if (!current || current.updated !== proposal.updated) {
      report("This record has changed or is unavailable. Refresh and request a new suggestion.");
      void load(managed).catch((e) => report(message(e)));
      return;
    }
    setOverlay({ type: "editor", kind: current.kind, item: current, draft: proposal.draft, expectedUpdated: proposal.updated });
  };
  const toggle = async (m: Memory) => {
    try {
      await save({ ...m, done: !m.done }, m.id);
      const current = useWorkspace.getState().items.find((item) => item.id === m.id);
      report(m.done ? "Reminder reopened" : current && !current.done ? "Occurrence completed; next reminder scheduled" : "Reminder completed");
    } catch (e) {
      report(message(e));
    }
  };
  const askQuestion = async (
    q: string,
    mode: "recall" | "brief" = "recall",
  ) => {
    go("Ask Memento");
    if (!q || pending.current) return;
    pending.current = true;
    setAsking(true);
    setQuestion(q);
    setPrompt("");
    setAnswer(null);
    setAnswerSucceeded(false);
    try {
      setAnswer(await ask(q, mode));
      setAnswerSucceeded(true);
    } catch (e) {
      setAnswer({ answer: message(e), sources: [] });
    } finally {
      pending.current = false;
      setAsking(false);
    }
  };
  const due = managed
    ? notifications.filter((n) => items.some((m) => m.id === n.id && !m.done && m.due === n.due))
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
            {loadError} {requestId && <p>Reference {requestId}</p>}
            <button onClick={reload} disabled={loading}>
              Retry
            </button>{" "}
            <button
              onClick={async () => {
                try {
                  await signOut();
                  window.location.reload();
                } catch {
                  setLoadError(
                    "Sign-out could not be completed. Please retry.",
                  );
                }
              }}
            >
              Sign out
            </button>
          </div>
        ) : (
          <p role="status">Opening your workspace…</p>
        )}
      </main>
    );
  if (managed && login)
    return <Account onSuccess={() => window.location.reload()} />;
  return (
    <div className={"app-shell" + (preferences.compact ? " compact" : "") + (collapsed ? " nav-collapsed" : "")}>
      {mobile && (
        <button
          className="scrim"
          aria-label="Close navigation"
          tabIndex={-1}
          onClick={() => setMobile(false)}
        />
      )}
      <aside id="workspace-navigation" className={"sidebar " + (mobile ? "opened" : "")}>
        <Brand />
        <div className="side-main">
          {navigationGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="side-label">{group.label}</div>
              <nav aria-label={group.label}>
                {visibleNavigation(navigation, group.items, access.ai).map(([label, Icon]) => (
                  <button key={label} className={"nav-item " + (view === label ? "selected" : "")} onClick={() => go(label)} aria-current={view === label ? "page" : undefined} title={label}>
                    <Icon size={18} /><span>{label}</span>
                    {label === "All memories" && <small>{all.length}</small>}
                    {label === "Reminders" && openReminders.length > 0 && <small>{openReminders.length}</small>}
                  </button>
                ))}
              </nav>
            </div>
          ))}
          <div className="side-label collections-label">Collections</div>
          <nav aria-label="Collections">
            {collections.map((c) => (
              <button
                className={
                  "nav-item collection-link " + (view === c ? "selected" : "")
                }
                key={c}
                aria-label={`${c} collection`}
                title={c}
                onClick={() => go(c)}
              >
                <i className={"dot " + color(c)} />
                <span>{c}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="sidebar-foot">
          {access.admin && (
            <button
              className="nav-item"
              title="Administration"
              onClick={() => { setMobile(false); setOverlay({ type: "admin" }); }}
            >
              <Shield size={18} />
              <span>Administration</span>
            </button>
          )}
          <button
            className="nav-item"
            title="Settings"
            onClick={() => { setMobile(false); setOverlay({ type: "settings" }); }}
          >
            <Settings2 size={18} />
            <span>Settings</span>
          </button>
          <button
            className="profile"
            aria-label={`${name} workspace settings`}
            onClick={() => { setMobile(false); setOverlay({ type: "settings" }); }}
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
      <nav className="mobile-bottom-nav" aria-label="Quick navigation" inert={mobile || undefined}>
        <button onClick={() => go("Overview")} aria-current={view === "Overview" ? "page" : undefined}><LayoutGrid size={20} /><span>Home</span></button>
        <button onClick={() => go("Tasks")} aria-current={view === "Tasks" ? "page" : undefined}><ListChecks size={20} /><span>Tasks</span></button>
        {access.writable ? <button onClick={() => setOverlay({ type: "capture" })}><Plus size={20} /><span>Capture</span></button> : <button onClick={() => go("Reminders")} aria-current={view === "Reminders" ? "page" : undefined}><Bell size={20} /><span>Reminders</span></button>}
        <button onClick={() => setOverlay({ type: "search" })}><Search size={20} /><span>Search</span></button>
        <button onClick={openMobileNavigation} aria-expanded={mobile} aria-controls="workspace-navigation"><Menu size={20} /><span>More</span></button>
      </nav>
      <div className="main" inert={mobile || undefined}>
        <header className="topbar">
          <div className="crumb">
            <button className="sidebar-toggle desktop-only" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}><PanelLeft size={17} /></button>
            <button
              className="mobile-menu"
              aria-expanded={mobile}
              aria-controls="workspace-navigation"
              onClick={openMobileNavigation}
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
              aria-label="Search workspace"
              onClick={() => setOverlay({ type: "search" })}
            >
              <Search size={15} />
              <span>Search workspace...</span>
              <kbd>⌘ K</kbd>
            </button>
            {access.writable && <Button className="top-capture" variant="outline" onClick={() => setOverlay({ type: "capture" })}>Quick capture</Button>}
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
              <h1>{view === "Overview" ? (now ? dashboardGreeting(now, name) : "Workspace overview") : view}</h1>
              <p>
                {descriptions[view] ||
                  "Memories in your " + view.toLowerCase() + " collection."}
              </p>
            </div>
            {access.writable && view !== "Tasks" && view !== "People" && view !== "Locations" && view !== "Finance" && view !== "Subscriptions" && view !== "Goals" && view !== "Habits" && view !== "Journal" && view !== "Timeline" && view !== "Connections" && view !== "AI memories" && (
              <Button
                onClick={() =>
                  create(view === "Reminders" ? "Reminder" : "Note")
                }
              >
                <Plus size={17} />
                New {view === "Reminders" ? "reminder" : "memory"}
              </Button>
            )}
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
              openGoal={(id) => { go("Goals"); if (recentScope) setGoalSelection({ scope: recentScope, id }); }}
              openHabit={(id) => { go("Habits"); if (recentScope) setHabitSelection({ scope: recentScope, id }); }}
              day={now ? dashboardDay(now) : ""}
            />
          ) : view === "Reminders" ? (
            <section className="list-panel full-list">
              <Button variant="outline" onClick={() => setShowReminderCalendar((showing) => !showing)}>{showReminderCalendar ? "Hide calendar" : "Show calendar"}</Button>
              {showReminderCalendar && <ReminderCalendar items={items} open={show} toggle={toggle} />}
              <div className="filter-bar">
                {["All", "Upcoming", "Due now", "Completed"].map((f) => (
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
                    (filter === "Completed" ? m.done : filter === "Due now" ? !m.done && !!m.due && !!now && new Date(m.due) <= now : !m.done)),
              ) ? (
                <ReminderRows
                  items={items
                    .filter(
                      (m) =>
                        m.kind === "Reminder" &&
                        (filter === "All" ||
                          (filter === "Completed" ? m.done : filter === "Due now" ? !m.done && !!m.due && !!now && new Date(m.due) <= now : !m.done)),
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
          ) : view === "Tasks" ? (
            <Tasks key={recentScope || "unavailable"} searchSelection={recentScope && taskSearch?.scope === recentScope ? taskSearch : null} managed={managed} writable={access.writable} />
          ) : view === "People" ? (
            <People key={recentScope || "unavailable"} searchSelection={recentScope && peopleSearch?.scope === recentScope ? peopleSearch : null} managed={managed} writable={access.writable} reviewReminder={(draft) => setOverlay({ type: "editor", kind: "Reminder", draft })} />
          ) : view === "Locations" ? (
            <Locations managed={managed} writable={access.writable} />
          ) : view === "Finance" ? (
            <Finance managed={managed} writable={access.writable} initialDraft={financeDraft} />
          ) : view === "Subscriptions" ? (
            <Subscriptions managed={managed} writable={access.writable} reviewReminder={(draft) => setOverlay({ type: "editor", kind: "Reminder", draft })} reviewExpense={(draft) => { setFinanceDraft(draft); go("Finance"); }} />
          ) : view === "Goals" ? (
            <Goals key={recentScope || "unavailable"} selection={recentScope && goalSelection?.scope === recentScope ? goalSelection : null} managed={managed} writable={access.writable} reviewReminder={(draft) => setOverlay({ type: "editor", kind: "Reminder", draft })} />
          ) : view === "Habits" ? (
            <Habits key={recentScope || "unavailable"} selection={recentScope && habitSelection?.scope === recentScope ? habitSelection : null} managed={managed} writable={access.writable} reviewReminder={(draft) => setOverlay({ type: "editor", kind: "Reminder", draft })} />
          ) : view === "Journal" ? (
            <Journal key={recentScope || "unavailable"} searchSelection={recentScope && journalSearch?.scope === recentScope ? journalSearch : null} managed={managed} writable={access.writable} />
          ) : view === "Timeline" ? (
            <Timeline items={items} open={show} />
          ) : view === "Connections" ? (
            <MemoryGraph items={items} open={show} />
          ) : view === "AI memories" && access.ai ? (
            <AiMemories managed={managed} writable={access.writable} initialSuggestion={memorySuggestion} initialDraft={memoryDraft} />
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
              {managed && (
                <Button
                  variant="outline"
                  disabled={asking}
                  onClick={() =>
                    askQuestion(
                      "Brief me on my recent workspace activity",
                      "brief",
                    )
                  }
                >
                  Generate workspace briefing
                </Button>
              )}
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
                  {!!answer?.peopleSources?.length && <p>{managed ? "People records supplied" : "People records used locally"}: {answer.peopleSources.map((person) => person.name).join(", ")}. <button className="text-link" onClick={() => go("People")}>View People</button></p>}
                  {!!answer?.aiUpdateProposals?.length && access.writable && <div><p>Suggested changes are not saved. Review each record before saving.</p>{answer.aiUpdateProposals.map((proposal, index) => <Button key={index} variant="outline" onClick={() => reviewUpdate(proposal)}>Review update: {proposal.title}</Button>)}</div>}
                  {!!answer?.aiDeletionProposals?.length && access.writable && <div><p>Nothing has been deleted. Open each record to review it and confirm deletion.</p>{answer.aiDeletionProposals.map((proposal) => <Button key={proposal.id} variant="outline" onClick={() => show(proposal.id)}>Review deletion: {proposal.title}</Button>)}</div>}
                  {!!answer?.aiProposals?.length && access.writable && <div><p>Suggested reminders have not been saved. Review each date and detail before saving.</p>{answer.aiProposals.map((draft, index) => <Button key={index} variant="outline" onClick={() => setOverlay({ type: "editor", kind: "Reminder", draft })}>Review reminder: {draft.title}</Button>)}</div>}
                  {!!answer?.aiSources?.length && <p>Approved AI memories used: {answer.aiSources.map((item) => item.title).join(", ")}. <button className="text-link" onClick={() => go("AI memories")}>Manage AI memories</button></p>}
                  {!!answer?.sources.length && (
                    <MemoryRows items={answer.sources} open={show} />
                  )}
                </div>
              )}
              {managed && !recentScope ? <p role="status">Conversations require an updated session. Refresh the workspace to try again.</p> : <Conversations key={recentScope || "unavailable"} managed={managed} writable={access.writable} autoSuggest={preferences.aiMemoryAutoSuggest} aiMemoryEnabled={preferences.aiMemoryEnabled} peopleAiEnabled={preferences.peopleAiEnabled} items={items} openMemory={show} reviewReminder={(draft) => setOverlay({ type: "editor", kind: "Reminder", draft })} openAiMemories={() => go("AI memories")} openPeople={() => go("People")} reviewDeletion={show} reviewUpdate={reviewUpdate} suggestMemory={(text) => { setMemorySuggestion(text); go("AI memories"); }} reviewMemory={(draft) => { setMemoryDraft(draft); go("AI memories"); }} />}
              <AssistantHistory managed={managed} writable={access.writable} current={answerSucceeded && answer && !asking && question && answer.answer ? { title: question.slice(0, 150), question, answer: answer.answer, source_ids: answer.sources.map((source) => source.id) } : null} open={(entry) => { setAnswerSucceeded(false); setQuestion(entry.question); setAnswer({ answer: entry.answer, sources: items.filter((item) => entry.source_ids.includes(item.id)) }); }} />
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
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </div>
      )}
      {overlay?.type === "search" && (
        <SearchDialog close={() => setOverlay(null)} select={show} selectPerson={(name) => { go("People"); if (recentScope) setPeopleSearch({ scope: recentScope, query: boundedSearchTerm(name) }); }} selectTask={(title) => { go("Tasks"); if (recentScope) setTaskSearch({ scope: recentScope, query: boundedSearchTerm(title) }); }} selectJournal={(title) => { go("Journal"); if (recentScope) setJournalSearch({ scope: recentScope, query: boundedSearchTerm(title) }); }} navigate={go} create={create} capture={() => setOverlay({ type: "capture" })} recent={recentForScope(recentSearches, recentScope)} remember={(query) => { if (recentScope) setRecentSearches((current) => rememberForScope(current, recentScope, query)); }} clearRecent={() => setRecentSearches(null)} />
      )}
      {overlay?.type === "capture" && access.writable && <QuickCapture collection={preferences.collection} close={() => setOverlay(null)} review={(draft) => setOverlay({ type: "editor", kind: draft.kind, draft })} saved={() => { setOverlay(null); report("Capture saved to your workspace"); }} />}
      {overlay?.type === "editor" && access.writable && (
        <Editor
          item={overlay.item}
          draft={overlay.draft}
          expectedUpdated={overlay.expectedUpdated}
          initialKind={overlay.kind}
          collection={
            collections.includes(view as Collection)
              ? (view as Collection)
              : preferences.collection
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
          reviewReminder={(draft) => setOverlay({ type: "editor", kind: "Reminder", draft })}
          reviewNote={(draft) => setOverlay({ type: "editor", kind: "Note", draft })}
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
      {overlay?.type === "admin" && access.admin && (
        <Dialog title="Administration" close={() => setOverlay(null)}>
          <AdminPanel />
        </Dialog>
      )}
      {overlay?.type === "settings" && (
        <Dialog title="Workspace settings" close={() => setOverlay(null)}>
          <AccountSettings install={install} />
        </Dialog>
      )}
    </div>
  );
}
function Account({ onSuccess }: { onSuccess: () => void }) {
  const [reset, setReset] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="account">
      <Brand />
      <section className="list-panel">
        <h1>
          {reset
            ? "Reset your password"
            : register
              ? "Create your workspace"
              : "Welcome back"}
        </h1>
        <form
          className="editor"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              if (reset) {
                const result = await requestPasswordReset(
                  String(f.get("email")),
                );
                setError(
                  result.error ||
                    "If this account exists, check your inbox for a reset link.",
                );
                return;
              }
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
          {!reset && (
            <label>
              Password
              <span className="password-field"><input
                name="password"
                type={showPassword ? "text" : "password"}
                minLength={8}
                maxLength={256}
                autoComplete={register ? "new-password" : "current-password"}
                required
              /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button></span>
            </label>
          )}
          {error && <p role="status">{error}</p>}
          <Button disabled={busy}>
            {busy
              ? "Please wait…"
              : reset
                ? "Send reset link"
                : register
                  ? "Create account"
                  : "Sign in"}
          </Button>
        </form>
        <button
          className="text-link"
          onClick={() => {
            setRegister(reset ? false : !register);
            setReset(false);
            setError("");
          }}
        >
          {register || reset
            ? "Sign in to an existing account"
            : "Create an account"}
        </button>
        {!register && !reset && (
          <button
            className="text-link recovery-link"
            onClick={() => {
              setReset(true);
              setError("");
            }}
          >
            Forgot password?
          </button>
        )}
      </section>
    </main>
  );
}
