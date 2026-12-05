import { taskInput, type Task, type TaskInput } from "../tasks";
let connection: Promise<IDBDatabase> | undefined;
function database() { if (!connection) connection = new Promise((resolve, reject) => {
 let blocked = false; const request = indexedDB.open("memento-tasks-v1", 1);
 request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("tasks")) request.result.createObjectStore("tasks", { keyPath: "id" }); };
 request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to open task storage.")); };
 request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
 request.onerror = () => { connection = undefined; reject(request.error); };
 }); return connection; }
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Task storage failed.")); }); }
export async function deviceTasks(page: number) { const db = await database(), rows = await read<Task[]>(db.transaction("tasks").objectStore("tasks").getAll()); rows.sort((a,b) => b.updated.localeCompare(a.updated) || b.id.localeCompare(a.id)); return { items: rows.slice(page*25,page*25+25), nextPage: rows.length > (page+1)*25 ? page+1 : null }; }
export async function deviceSaveTask(input: TaskInput, id?: string) { const value = taskInput.parse(input), db = await database(), tx = db.transaction("tasks","readwrite"), done = complete(tx), store = tx.objectStore("tasks"), old = id ? await read<Task | undefined>(store.get(id)) : undefined; if (id && !old) { await done; throw new Error("Task not found."); } const now = new Date().toISOString(), item: Task = { ...value, id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); await done; return item; }
export async function deviceRemoveTask(id: string) { const db = await database(), tx = db.transaction("tasks","readwrite"), done = complete(tx), store = tx.objectStore("tasks"), old = await read<Task | undefined>(store.get(id)); if (!old) { await done; throw new Error("Task not found."); } store.delete(id); await done; }
