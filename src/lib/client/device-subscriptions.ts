import { subscriptionInput, monthlyEstimates, upcomingSubscriptions, type Subscription, type SubscriptionInput } from "../subscriptions";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-subscriptions-v1", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("subscriptions")) request.result.createObjectStore("subscriptions", { keyPath: "id" }); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade subscription storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Subscription storage failed.")); }); }
export async function deviceSubscriptions(page: number) {
  const db = await database(), rows = await read<Subscription[]>(db.transaction("subscriptions").objectStore("subscriptions").getAll());
  rows.sort((a, b) => a.renewal_date.localeCompare(b.renewal_date) || a.id.localeCompare(b.id));
  return { items: rows.slice(page * 25, page * 25 + 25), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceSaveSubscription(input: SubscriptionInput, id?: string) {
  const value = subscriptionInput.parse(input), db = await database(), tx = db.transaction("subscriptions", "readwrite"), done = complete(tx), store = tx.objectStore("subscriptions"), old = id ? await read<Subscription | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Subscription not found."); }
  const now = new Date().toISOString(), item: Subscription = { ...value, id: id || crypto.randomUUID(), created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveSubscription(id: string) {
  const db = await database(), tx = db.transaction("subscriptions", "readwrite"), done = complete(tx), store = tx.objectStore("subscriptions"), old = await read<Subscription | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Subscription not found."); } store.delete(id); await done;
}

export async function deviceSubscriptionEstimates() {
  const db = await database(), rows = await read<Subscription[]>(db.transaction("subscriptions").objectStore("subscriptions").getAll()); return monthlyEstimates(rows);
}

export async function deviceUpcomingSubscriptions(day: string) {
  const db = await database(), rows = await read<Subscription[]>(db.transaction("subscriptions").objectStore("subscriptions").getAll()); return upcomingSubscriptions(rows, day);
}
