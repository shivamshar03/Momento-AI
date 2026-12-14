import { z } from "zod";
import { deviceList } from "./device";
import { calendarDate } from "../calendar-date";
import { journalInput, journalTitleSearchInput, journalCalendarCounts, journalTagInput, type JournalEntry, type JournalInput, type JournalTag } from "../journal";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-journal-v1", 3);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("entries")) request.result.createObjectStore("entries", { keyPath: "id" }); if (!request.result.objectStoreNames.contains("tags")) request.result.createObjectStore("tags", { keyPath: ["entry_id", "label"] }).createIndex("entry", "entry_id"); if (!request.result.objectStoreNames.contains("files")) request.result.createObjectStore("files", { keyPath: ["entry_id", "file_id"] }).createIndex("entry", "entry_id"); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade journal storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Journal storage failed.")); }); }
export async function deviceJournal(page: number, query = "", mood = "", tag = "") {
  const db = await database(), tx = db.transaction(["entries", "tags"]), rows = await read<JournalEntry[]>(tx.objectStore("entries").getAll()), tags = tag.trim() ? await read<JournalTag[]>(tx.objectStore("tags").getAll()) : [], ids = new Set(tags.filter((item) => item.label === tag.trim()).map((item) => item.entry_id)); const term = query.trim().toLocaleLowerCase(), matches = rows.filter((row) => (!tag.trim() || ids.has(row.id)) && (!mood || row.mood === mood) && (row.title.toLocaleLowerCase().includes(term) || row.content.toLocaleLowerCase().includes(term))); matches.sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.id.localeCompare(a.id)); return { items: matches.slice(page * 25, page * 25 + 25), nextPage: matches.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceSaveJournal(input: JournalInput, id?: string) {
  const value = journalInput.parse(input), db = await database(), tx = db.transaction("entries", "readwrite"), done = complete(tx), store = tx.objectStore("entries"), old = id ? await read<JournalEntry | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Journal entry not found."); } const now = new Date().toISOString(), item: JournalEntry = { ...value, id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveJournal(id: string) {
  const db = await database(), tx = db.transaction(["entries", "tags", "files"], "readwrite"), done = complete(tx), store = tx.objectStore("entries"), old = await read<JournalEntry | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Journal entry not found."); } store.delete(id); const tags = tx.objectStore("tags"), cursor = tags.index("entry").openKeyCursor(IDBKeyRange.only(id)); cursor.onsuccess = () => { const row = cursor.result; if (row) { tags.delete(row.primaryKey); row.continue(); } }; const files = tx.objectStore("files"), fileCursor = files.index("entry").openKeyCursor(IDBKeyRange.only(id)); fileCursor.onsuccess = () => { const row = fileCursor.result; if (row) { files.delete(row.primaryKey); row.continue(); } }; await done;
}

export async function deviceJournalDay(day: string, page: number) {
  calendarDate.parse(day); const db = await database(), all = await read<JournalEntry[]>(db.transaction("entries").objectStore("entries").getAll()), rows = all.filter((row) => row.entry_date === day).sort((a, b) => b.id.localeCompare(a.id));
  return { items: rows.slice(page * 25, page * 25 + 25), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}

export async function deviceJournalCalendarCounts(month: string) {
  const db = await database(), rows = await read<JournalEntry[]>(db.transaction("entries").objectStore("entries").getAll()); return journalCalendarCounts(rows, month);
}

export async function deviceJournalTags(entryId: string) {
  const db = await database(), rows = await read<JournalTag[]>(db.transaction("tags").objectStore("tags").index("entry").getAll(entryId)); return rows.sort((a, b) => a.label.localeCompare(b.label)).slice(0, 20);
}
export async function deviceAddJournalTag(entryId: string, raw: string) {
  const { label } = journalTagInput.parse({ label: raw }), db = await database(), tx = db.transaction(["entries", "tags"], "readwrite"), done = complete(tx), store = tx.objectStore("tags"), entry = await read<JournalEntry | undefined>(tx.objectStore("entries").get(entryId)), existing = await read<JournalTag | undefined>(store.get([entryId, label]));
  if (!entry || existing) { await done; throw new Error(!entry ? "Journal entry not found." : "This tag already exists."); }
  const tag = { entry_id: entryId, label, created: new Date().toISOString() }; store.add(tag); await done; return tag;
}
export async function deviceRemoveJournalTag(entryId: string, raw: string) {
  const { label } = journalTagInput.parse({ label: raw }), db = await database(), tx = db.transaction("tags", "readwrite"), done = complete(tx), store = tx.objectStore("tags"), tag = await read<JournalTag | undefined>(store.get([entryId, label]));
  if (!tag) { await done; throw new Error("Journal tag not found."); } store.delete([entryId, label]); await done;
}

export async function deviceJournalFiles(entryId: string) {
  z.string().uuid().parse(entryId); const db = await database(), links = await read<{ entry_id: string; file_id: string; created: string }[]>(db.transaction("files").objectStore("files").index("entry").getAll(entryId)), files = await deviceList();
  return links.sort((a, b) => b.created.localeCompare(a.created) || b.file_id.localeCompare(a.file_id)).slice(0, 100).map((link) => { const file = files.find((item) => item.id === link.file_id && item.kind === "File"); return { file_id: link.file_id, created: link.created, file: file ? { id: file.id, title: file.title, kind: file.kind } : null }; });
}
export async function deviceLinkJournalFile(entryId: string, fileId: string) {
  z.string().uuid().parse(entryId); z.string().uuid().parse(fileId); if (!(await deviceList()).some((item) => item.id === fileId && item.kind === "File")) throw new Error("File not found.");
  const db = await database(), tx = db.transaction(["entries", "files"], "readwrite"), done = complete(tx), entry = await read<JournalEntry | undefined>(tx.objectStore("entries").get(entryId)), store = tx.objectStore("files"), existing = await read(store.get([entryId, fileId]));
  if (!entry || existing) { await done; throw new Error(!entry ? "Journal entry not found." : "File is already linked."); } store.add({ entry_id: entryId, file_id: fileId, created: new Date().toISOString() }); await done;
}
export async function deviceUnlinkJournalFile(entryId: string, fileId: string) {
  z.string().uuid().parse(entryId); z.string().uuid().parse(fileId); const db = await database(), tx = db.transaction("files", "readwrite"), done = complete(tx); tx.objectStore("files").delete([entryId, fileId]); await done;
}

export async function deviceJournalTitleSearch(query: string, page: number) {
  const value = journalTitleSearchInput.parse({ query, page }), db = await database(), rows = await read<JournalEntry[]>(db.transaction("entries").objectStore("entries").getAll());
  const matches = rows.filter((entry) => entry.title.toLocaleLowerCase().includes(value.query.toLocaleLowerCase())).sort((a,b) => b.entry_date.localeCompare(a.entry_date) || b.id.localeCompare(a.id));
  return { items: matches.slice(page * 25, page * 25 + 25).map(({ id,title,entry_date }) => ({ id,title,entry_date })), nextPage: matches.length > (page + 1) * 25 ? page + 1 : null };
}
