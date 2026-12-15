"use client";
import { WarrantyOverview } from "./warranty-overview";
import { deviceSnoozeReminder } from "@/lib/client/device";
import { LoanOverview } from "./loan-overview";
import { useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  FileStack,
  Layers3,
  Plus,
  Sparkles,
} from "lucide-react";
import { collections, type Memory } from "@/lib/memory";
import { useWorkspace, json } from "@/lib/client/workspace";
import { age, color, dueLabel, FolderArt, MemoryIcon, Tag } from "./visuals";
import { SubscriptionOverview } from "./subscription-overview";
import { TodayTasks } from "./today-tasks";
import { GoalOverview } from "./goal-overview";
import { HabitOverview } from "./habit-overview";
import { FinanceOverview } from "./finance-overview";

export function AssistantBanner({ onAsk }: { onAsk: (q: string) => void }) {
  const [q, setQ] = useState("");
  return (
    <section className="assistant-banner">
      <div className="hero-grid" />
      <div className="hero-art" aria-hidden="true">
        <span className="orbit" />
        <span className="star s1">✧</span>
        <span className="star s2">✧</span>
        <span className="star s3">+</span>
        <img src="/memory-knot.webp" alt="" fetchPriority="high" />
      </div>
      <div className="hero-content">
        <div className="hero-label">
          <Sparkles size={13} /> MEMORY ASSISTANT
        </div>
        <h2>Ask your memory.</h2>
        <p>Find answers in the things you’ve saved.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAsk(q.trim());
          }}
        >
          <Sparkles size={17} />
          <input
            aria-label="Ask Memento"
            placeholder="Ask Memento a question…"
            value={q}
            maxLength={600}
            onChange={(e) => setQ(e.target.value)}
          />
          <button aria-label="Ask question">
            <ArrowUp size={17} />
          </button>
        </form>
      </div>
    </section>
  );
}
export function MemoryRows({
  items,
  open,
}: {
  items: Memory[];
  open: (id: string) => void;
}) {
  return (
    <div className="memory-rows">
      {items.map((m) => (
        <button className="memory-row" key={m.id} onClick={() => open(m.id)}>
          <MemoryIcon kind={m.kind} />
          <span className="row-copy">
            <strong>{m.title}</strong>
            <small>
              {m.kind}
              <i /> {age(m.updated)}
            </small>
          </span>
          <Tag name={m.collection} />
        </button>
      ))}
    </div>
  );
}
export function ReminderRows({
  items,
  toggle,
  open,
}: {
  items: Memory[];
  toggle: (m: Memory) => void;
  open: (id: string) => void;
}) {
  const { access, managed, load, preferences } = useWorkspace();
  const writable = access.writable;
  const [snoozing, setSnoozing] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function snooze(m: Memory, minutes: number) {
    if (!m.due) return;
    setSnoozing(m.id);
    setError("");
    try {
      if (managed) {
        await json(`/api/memories/${m.id}/snooze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ minutes, due: m.due }) });
        await load(true);
      } else { const updated = await deviceSnoozeReminder(m.id, m.due, minutes); useWorkspace.setState((state) => ({ items: [updated, ...state.items.filter((item) => item.id !== updated.id)] })); }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not snooze reminder."); }
    finally { setSnoozing(null); }
  }
  return (
    <div className="reminder-rows">
      {error && <p role="alert">{error}</p>}
      {items.map((m) => (
        <div
          className={"reminder-row " + (m.done ? "finished" : "")}
          key={m.id}
        >
          <button
            disabled={!writable}
            className="check-box"
            aria-label={(m.done ? "Reopen " : "Complete ") + m.title}
            onClick={() => toggle(m)}
          >
            {m.done && <Check size={12} />}
          </button>
          <button className="reminder-copy" onClick={() => open(m.id)}>
            <strong>{m.title}</strong>
            <small>
              <Clock3 size={12} />
              {dueLabel(m.due)}
            </small>
          </button>
          {writable && !m.done && <div className="snooze-actions" aria-label={`Snooze ${m.title}`}>
            <button disabled={snoozing === m.id} onClick={() => snooze(m, preferences.snoozeMinutes)}>Snooze {preferences.snoozeMinutes} min</button>
          </div>}
        </div>
      ))}
    </div>
  );
}
export function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <FileStack size={24} />
      <p>{text}</p>
    </div>
  );
}
export default function Overview({
  items,
  go,
  open,
  onAsk,
  toggle,
  addReminder,
  openGoal,
  openHabit,
  day,
}: {
  items: Memory[];
  go: (s: string) => void;
  open: (id: string) => void;
  onAsk: (q: string) => void;
  toggle: (m: Memory) => void;
  addReminder: () => void;
  openGoal: (id: string) => void;
  openHabit: (id: string) => void;
  day: string;
}) {
  const access = useWorkspace((s) => s.access);
  const managed = useWorkspace((s) => s.managed);
  const account = useWorkspace((s) => s.account);
  const goalScope = managed ? (account?.userId ? `account:${account.userId}` : null) : "device";
  const records = items.filter((m) => m.kind !== "Reminder");
  const reminders = items
    .filter((m) => m.kind === "Reminder" && !m.done)
    .sort((a, b) => (a.due || "").localeCompare(b.due || ""));
  return (
    <>
      {access.ai && <AssistantBanner onAsk={onAsk} />}
      <TodayTasks managed={managed} day={day} go={go} />
      <section className="collection-section">
        <div className="section-heading">
          <h2>Collections</h2>
          <span className="section-count">{collections.length}</span>
        </div>
        <div className="collection-grid">
          {collections.map((c) => (
            <button
              key={c}
              className={"collection-card " + color(c)}
              onClick={() => go(c)}
            >
              <FolderArt name={c} />
              <ArrowUpRight className="folder-open" size={16} />
              <strong>{c}</strong>
              <small>
                {records.filter((m) => m.collection === c).length} memories
              </small>
            </button>
          ))}
        </div>
      </section>
      <div className="overview-lower">
        <section className="list-panel">
          <div className="panel-head">
            <div>
              <Layers3 size={17} />
              <h2>Recent memories</h2>
            </div>
            <button onClick={() => go("All memories")}>
              View all
              <ChevronRight size={14} />
            </button>
          </div>
          {records.length ? (
            <MemoryRows
              items={[...records]
                .sort((a, b) => b.updated.localeCompare(a.updated))
                .slice(0, 5)}
              open={open}
            />
          ) : (
            <Empty text="Your saved memories will appear here." />
          )}
        </section>
        <section className="list-panel reminders-panel">
          <div className="panel-head">
            <div>
              <Bell size={17} />
              <h2>Upcoming reminders</h2>
            </div>
            <button
              aria-label="View all reminders"
              onClick={() => go("Reminders")}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          {reminders.length ? (
            <ReminderRows
              items={reminders.slice(0, 3)}
              toggle={toggle}
              open={open}
            />
          ) : (
            <Empty text="You’re all caught up." />
          )}
          {access.writable && (
            <button className="inline-add" onClick={addReminder}>
              <Plus size={15} />
              Add reminder
            </button>
          )}
        </section>
      </div>
      <section className="overview-group" aria-labelledby="overview-progress-heading">
        <div className="overview-group-heading"><h2 id="overview-progress-heading">Your progress</h2><p>Recent goals, today’s habits and this month’s finances.</p></div>
        <div className="overview-progress-grid">
          <GoalOverview key={goalScope || "unavailable"} managed={managed} scope={goalScope} go={go} openGoal={openGoal} />
          <HabitOverview key={goalScope || "unavailable"} managed={managed} scope={goalScope} day={day} go={go} openHabit={openHabit} />
          <FinanceOverview key={goalScope || "unavailable"} managed={managed} scope={goalScope} day={day} go={go} />
        </div>
      </section>
      <section className="overview-group" aria-labelledby="overview-upcoming-heading">
        <div className="overview-group-heading"><h2 id="overview-upcoming-heading">Coming up</h2><p>Renewals and items that may need your attention.</p></div>
        <div className="overview-upcoming-grid">
          <SubscriptionOverview managed={managed} go={go} />
          <WarrantyOverview managed={managed} open={open} />
          <LoanOverview managed={managed} open={open} />
        </div>
      </section>
    </>
  );
}
