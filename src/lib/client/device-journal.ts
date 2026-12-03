import { calendarDate } from "../calendar-date";
import { journalInput, journalCalendarCounts, type JournalEntry, type JournalInput } from "../journal";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-journal-v1", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("entries")) request.result.createObjectStore("entries", { keyPath: "id" }); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade journal storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Journal storage failed.")); }); }
export async function deviceJournal(page: number, query = "", mood = "") {
  const db = await database(), rows = await read<JournalEntry[]>(db.transaction("entries").objectStore("entries").getAll()); const term = query.trim().toLocaleLowerCase(), matches = rows.filter((row) => (!mood || row.mood === mood) && (row.title.toLocaleLowerCase().includes(term) || row.content.toLocaleLowerCase().includes(term))); matches.sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.id.localeCompare(a.id)); return { items: matches.slice(page * 25, page * 25 + 25), nextPage: matches.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceSaveJournal(input: JournalInput, id?: string) {
  const value = journalInput.parse(input), db = await database(), tx = db.transaction("entries", "readwrite"), done = complete(tx), store = tx.objectStore("entries"), old = id ? await read<JournalEntry | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Journal entry not found."); } const now = new Date().toISOString(), item: JournalEntry = { ...value, id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveJournal(id: string) {
  const db = await database(), tx = db.transaction("entries", "readwrite"), done = complete(tx), store = tx.objectStore("entries"), old = await read<JournalEntry | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Journal entry not found."); } store.delete(id); await done;
}

export async function deviceJournalDay(day: string, page: number) {
  calendarDate.parse(day); const db = await database(), all = await read<JournalEntry[]>(db.transaction("entries").objectStore("entries").getAll()), rows = all.filter((row) => row.entry_date === day).sort((a, b) => b.id.localeCompare(a.id));
  return { items: rows.slice(page * 25, page * 25 + 25), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}

export async function deviceJournalCalendarCounts(month: string) {
  const db = await database(), rows = await read<JournalEntry[]>(db.transaction("entries").objectStore("entries").getAll()); return journalCalendarCounts(rows, month);
}
