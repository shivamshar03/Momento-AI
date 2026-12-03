import { transactionInput, summarizeTransactions, summarizeCategories, type FinanceTransaction, type TransactionInput } from "../finance";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-finance-v1", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("transactions")) request.result.createObjectStore("transactions", { keyPath: "id" }); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade local finance storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Finance storage failed.")); }); }
export async function deviceTransactions(page: number) {
  const db = await database(), rows = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll());
  rows.sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.id.localeCompare(a.id));
  return { items: rows.slice(page * 25, page * 25 + 25), nextPage: rows.length > (page + 1) * 25 ? page + 1 : null };
}
export async function deviceSaveTransaction(input: TransactionInput, id?: string) {
  const value = transactionInput.parse(input), db = await database(), tx = db.transaction("transactions", "readwrite"), done = complete(tx), store = tx.objectStore("transactions"), old = id ? await read<FinanceTransaction | undefined>(store.get(id)) : undefined;
  if (id && !old) { await done; throw new Error("Transaction not found."); }
  const now = new Date().toISOString(), item: FinanceTransaction = { ...value, id: id || crypto.randomUUID(), created: old?.created || now, updated: now };
  store.put(item); await done; return item;
}
export async function deviceRemoveTransaction(id: string) {
  const db = await database(), tx = db.transaction("transactions", "readwrite"), done = complete(tx), store = tx.objectStore("transactions"), old = await read<FinanceTransaction | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Transaction not found."); } store.delete(id); await done;
}

export async function deviceFinanceSummary(month: string) {
  const db = await database(), rows = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll());
  return summarizeTransactions(rows, month);
}

export async function deviceFinanceCategories(month: string) {
  const db = await database(), rows = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll());
  return summarizeCategories(rows, month);
}
