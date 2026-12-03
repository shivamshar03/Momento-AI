import { goalInput, type Goal, type GoalInput } from "../goals";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-goals-v1", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("goals")) request.result.createObjectStore("goals", { keyPath: "id" }); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade goals storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Goal storage failed.")); }); }
export async function deviceGoals(page: number) {
  const db = await database(), rows = await read<Goal[]>(db.transaction("goals").objectStore("goals").getAll()); rows.sort((a, b) => b.updated.localeCompare(a.updated) || b.id.localeCompare(a.id));
  return { items: rows.slice(page * 25, page * 25 + 25), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceSaveGoal(input: GoalInput, id?: string) {
  const value = goalInput.parse(input), db = await database(), tx = db.transaction("goals", "readwrite"), done = complete(tx), store = tx.objectStore("goals"), old = id ? await read<Goal | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Goal not found."); }
  const now = new Date().toISOString(), item: Goal = { ...value, id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveGoal(id: string) {
  const db = await database(), tx = db.transaction("goals", "readwrite"), done = complete(tx), store = tx.objectStore("goals"), old = await read<Goal | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Goal not found."); } store.delete(id); await done;
}
