import { z } from "zod";
import { monthBounds } from "../finance";
import { habitInput, habitDay, streakWindow, habitStreak, historyWindow, habitHistory, habitScheduledStreak, type Habit, type HabitInput } from "../habits";
type StoredHabit = Omit<Habit, "checked">;
type Checkin = { habit_id: string; day: string };
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-habits-v1", 1);
    request.onupgradeneeded = () => { const db = request.result; if (!db.objectStoreNames.contains("habits")) db.createObjectStore("habits", { keyPath: "id" }); if (!db.objectStoreNames.contains("checkins")) { const store = db.createObjectStore("checkins", { keyPath: ["habit_id", "day"] }); store.createIndex("habit", "habit_id"); store.createIndex("day", "day"); } };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade habit storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Habit storage failed.")); }); }
export async function deviceHabits(page: number, day: string) {
  habitDay.parse(day); const db = await database(), tx = db.transaction(["habits", "checkins"]), rows = await read<StoredHabit[]>(tx.objectStore("habits").getAll()), checks = await read<Checkin[]>(tx.objectStore("checkins").index("day").getAll(day));
  rows.sort((a, b) => b.updated.localeCompare(a.updated) || b.id.localeCompare(a.id)); const checked = new Set(checks.map((row) => row.habit_id));
  return { items: rows.slice(page * 25, page * 25 + 25).map((row) => ({ ...row, schedule_mask: row.schedule_mask ?? 127, checked: checked.has(row.id) })), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceHabitForDay(id: string, day: string) {
  z.string().uuid().parse(id); habitDay.parse(day);
  const db = await database(), tx = db.transaction(["habits", "checkins"]), habit = await read<StoredHabit | undefined>(tx.objectStore("habits").get(id));
  if (!habit) throw new Error("Habit not found.");
  const check = await read<Checkin | undefined>(tx.objectStore("checkins").get([id, day]));
  return { item: { ...habit, schedule_mask: habit.schedule_mask ?? 127, checked: Boolean(check) }, schedule_available: true };
}
export async function deviceSaveHabit(input: HabitInput, id?: string) {
  const value = habitInput.parse(input), db = await database(), tx = db.transaction("habits", "readwrite"), done = complete(tx), store = tx.objectStore("habits"), old = id ? await read<StoredHabit | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Habit not found."); } const now = new Date().toISOString(), item: StoredHabit = { ...value, schedule_mask: value.schedule_mask ?? old?.schedule_mask ?? 127, id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveHabit(id: string) {
  const db = await database(), tx = db.transaction(["habits", "checkins"], "readwrite"), done = complete(tx), store = tx.objectStore("habits"), old = await read<StoredHabit | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Habit not found."); } store.delete(id); const checks = tx.objectStore("checkins"), cursor = checks.index("habit").openKeyCursor(IDBKeyRange.only(id)); cursor.onsuccess = () => { const row = cursor.result; if (row) { checks.delete(row.primaryKey); row.continue(); } }; await done;
}
export async function deviceSetHabitCheckin(id: string, day: string, checked: boolean) {
  habitDay.parse(day); const db = await database(), tx = db.transaction(["habits", "checkins"], "readwrite"), done = complete(tx), habit = await read<StoredHabit | undefined>(tx.objectStore("habits").get(id));
  if (!habit) { await done; throw new Error("Habit not found."); } if (checked && habit.archived) { await done; throw new Error("Restore the habit before adding a check-in."); }
  const store = tx.objectStore("checkins"); if (checked) store.put({ habit_id: id, day }); else store.delete([id, day]); await done;
}

export async function deviceHabitStreak(id: string, day: string) {
  const { start, end } = streakWindow(day), db = await database(), tx = db.transaction(["habits", "checkins"]), habit = await read<StoredHabit | undefined>(tx.objectStore("habits").get(id));
  if (!habit) throw new Error("Habit not found.");
  const checks = await read<Checkin[]>(tx.objectStore("checkins").getAll(IDBKeyRange.bound([id, start], [id, end])));
  return habitStreak(checks.map((row) => row.day), day);
}

export async function deviceHabitHistory(id: string, day: string) {
  const { start, end } = historyWindow(day), db = await database(), tx = db.transaction(["habits", "checkins"]), habit = await read<StoredHabit | undefined>(tx.objectStore("habits").get(id));
  if (!habit) throw new Error("Habit not found.");
  const checks = await read<Checkin[]>(tx.objectStore("checkins").getAll(IDBKeyRange.bound([id, start], [id, end])));
  return habitHistory(checks.map((row) => row.day), day);
}

export async function deviceHabitScheduledStreak(id: string, day: string) {
  const { start, end } = streakWindow(day), db = await database(), tx = db.transaction(["habits", "checkins"]), habit = await read<StoredHabit | undefined>(tx.objectStore("habits").get(id));
  if (!habit) throw new Error("Habit not found.");
  const checks = await read<Checkin[]>(tx.objectStore("checkins").getAll(IDBKeyRange.bound([id, start], [id, end])));
  return habitScheduledStreak(checks.map((row) => row.day), day, habit.schedule_mask ?? 127);
}

export async function deviceHabitCalendar(id: string, month: string) {
  const { start, end } = monthBounds(month), db = await database(), tx = db.transaction(["habits", "checkins"]), habit = await read<StoredHabit | undefined>(tx.objectStore("habits").get(id));
  if (!habit) throw new Error("Habit not found.");
  const checks = await read<Checkin[]>(tx.objectStore("checkins").getAll(IDBKeyRange.bound([id, start], [id, end], false, true)));
  return checks.map((row) => row.day);
}

export async function deviceGetHabit(id: string) {
  const db = await database(); return (await read<StoredHabit | undefined>(db.transaction("habits").objectStore("habits").get(id))) || null;
}
