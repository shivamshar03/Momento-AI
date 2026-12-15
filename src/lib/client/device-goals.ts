import { z } from "zod";
import { deviceGetHabit } from "./device-habits";
import { goalInput, milestoneInput, goalProgressChanged, type GoalHistory, type Goal, type GoalInput, type Milestone, type MilestoneInput } from "../goals";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-goals-v1", 4);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("goals")) request.result.createObjectStore("goals", { keyPath: "id" }); if (!request.result.objectStoreNames.contains("milestones")) request.result.createObjectStore("milestones", { keyPath: "id" }).createIndex("goal", "goal_id"); if (!request.result.objectStoreNames.contains("history")) request.result.createObjectStore("history", { keyPath: "id" }).createIndex("goal", "goal_id"); if (!request.result.objectStoreNames.contains("habit_links")) request.result.createObjectStore("habit_links", { keyPath: ["goal_id", "habit_id"] }).createIndex("goal", "goal_id"); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade goals storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Goal storage failed.")); }); }
export async function deviceGoals(page: number) {
  const db = await database(), rows = await read<Goal[]>(db.transaction("goals").objectStore("goals").getAll()); rows.sort((a, b) => b.updated.localeCompare(a.updated) || b.id.localeCompare(a.id));
  return { items: rows.slice(page * 25, page * 25 + 25).map((row) => ({ ...row, priority: row.priority ?? "", horizon: row.horizon ?? "" })), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceGetGoal(id: string) {
  z.string().uuid().parse(id); const db = await database(), row = await read<Goal | undefined>(db.transaction("goals").objectStore("goals").get(id));
  if (!row) throw new Error("Goal not found.");
  return { item: { ...row, priority: row.priority ?? "", horizon: row.horizon ?? "" }, classification_available: true };
}
export async function deviceSaveGoal(input: GoalInput, id?: string) {
  const value = goalInput.parse(input), db = await database(), tx = db.transaction(["goals", "history"], "readwrite"), done = complete(tx), store = tx.objectStore("goals"), old = id ? await read<Goal | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Goal not found."); }
  const now = new Date().toISOString(), item: Goal = { ...value, priority: value.priority ?? old?.priority ?? "", horizon: value.horizon ?? old?.horizon ?? "", id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); if (!old || goalProgressChanged(old, item)) tx.objectStore("history").add({ id: crypto.randomUUID(), goal_id: item.id, target: item.target, progress: item.progress, unit: item.unit, completed: item.completed, recorded_at: now }); await done; return item;
}
export async function deviceRemoveGoal(id: string) {
  const db = await database(), tx = db.transaction(["goals", "milestones", "history", "habit_links"], "readwrite"), done = complete(tx), store = tx.objectStore("goals"), old = await read<Goal | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Goal not found."); } store.delete(id); const milestones = tx.objectStore("milestones"), cursor = milestones.index("goal").openKeyCursor(IDBKeyRange.only(id)); cursor.onsuccess = () => { const row = cursor.result; if (row) { milestones.delete(row.primaryKey); row.continue(); } }; const history = tx.objectStore("history"), historyCursor = history.index("goal").openKeyCursor(IDBKeyRange.only(id)); historyCursor.onsuccess = () => { const row = historyCursor.result; if (row) { history.delete(row.primaryKey); row.continue(); } }; const links = tx.objectStore("habit_links"), linkCursor = links.index("goal").openKeyCursor(IDBKeyRange.only(id)); linkCursor.onsuccess = () => { const row = linkCursor.result; if (row) { links.delete(row.primaryKey); row.continue(); } }; await done;
}

export async function deviceMilestones(goalId: string) {
  const db = await database(), rows = await read<Milestone[]>(db.transaction("milestones").objectStore("milestones").index("goal").getAll(goalId)); return rows.sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)).slice(0, 100);
}
export async function deviceSaveMilestone(goalId: string, input: MilestoneInput, id?: string) {
  const value = milestoneInput.parse(input), db = await database(), tx = db.transaction(["goals", "milestones"], "readwrite"), done = complete(tx), store = tx.objectStore("milestones"), goal = await read<Goal | undefined>(tx.objectStore("goals").get(goalId)), old = id ? await read<Milestone | undefined>(store.get(id)) : undefined;
  if (!goal || (id && (!old || old.goal_id !== goalId))) { await done; throw new Error("Goal or milestone not found."); }
  const now = new Date().toISOString(), item: Milestone = { ...value, id: id || crypto.randomUUID(), goal_id: goalId, created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveMilestone(goalId: string, id: string) {
  const db = await database(), tx = db.transaction("milestones", "readwrite"), done = complete(tx), store = tx.objectStore("milestones"), old = await read<Milestone | undefined>(store.get(id));
  if (!old || old.goal_id !== goalId) { await done; throw new Error("Milestone not found."); } store.delete(id); await done;
}

export async function deviceGoalHistory(goalId: string) {
  const db = await database(), rows = await read<GoalHistory[]>(db.transaction("history").objectStore("history").index("goal").getAll(goalId)); return rows.sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id.localeCompare(a.id)).slice(0, 100);
}

async function deviceGoalHabitList(goalId: string, page: number | null) {
  z.string().uuid().parse(goalId); if (page !== null) z.number().int().min(0).max(10000).parse(page);
  const db = await database(), links = await read<{ goal_id: string; habit_id: string; created: string }[]>(db.transaction("habit_links").objectStore("habit_links").index("goal").getAll(goalId));
  links.sort((a, b) => b.created.localeCompare(a.created) || b.habit_id.localeCompare(a.habit_id)); const visible = page === null ? links.slice(0, 100) : links.slice(page * 25, page * 25 + 25);
  const items = await Promise.all(visible.map(async (link) => { const habit = await deviceGetHabit(link.habit_id); return { habit_id: link.habit_id, created: link.created, habit: habit ? { id: habit.id, title: habit.title, archived: habit.archived } : null }; }));
  return { items, nextPage: page !== null && links.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceGoalHabits(goalId: string) { return (await deviceGoalHabitList(goalId, null)).items; }
export async function deviceGoalHabitPage(goalId: string, page: number) { return deviceGoalHabitList(goalId, page); }
export async function deviceLinkGoalHabit(goalId: string, habitId: string) {
  z.string().uuid().parse(goalId); z.string().uuid().parse(habitId); if (!await deviceGetHabit(habitId)) throw new Error("Habit not found.");
  const db = await database(), tx = db.transaction(["goals", "habit_links"], "readwrite"), done = complete(tx), goal = await read<Goal | undefined>(tx.objectStore("goals").get(goalId)), links = tx.objectStore("habit_links"), old = await read(links.get([goalId, habitId]));
  if (!goal || old) { await done; throw new Error(!goal ? "Goal not found." : "Habit is already linked."); } links.add({ goal_id: goalId, habit_id: habitId, created: new Date().toISOString() }); await done;
}
export async function deviceUnlinkGoalHabit(goalId: string, habitId: string) {
  z.string().uuid().parse(goalId); z.string().uuid().parse(habitId); const db = await database(), tx = db.transaction("habit_links", "readwrite"), done = complete(tx); tx.objectStore("habit_links").delete([goalId, habitId]); await done;
}
