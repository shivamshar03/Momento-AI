import { z } from "zod";
import { deviceList } from "./device";
import { transactionInput, summarizeTransactions, summarizeCategories, expenseTrend, budgetInput, monthBounds, transactionFilters, transactionQuery, type TransactionFilters, type FinanceBudget, type FinanceTransaction, type TransactionInput } from "../finance";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open("memento-finance-v1", 3);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("transactions")) request.result.createObjectStore("transactions", { keyPath: "id" }); if (!request.result.objectStoreNames.contains("budgets")) request.result.createObjectStore("budgets", { keyPath: ["month", "currency"] }); if (!request.result.objectStoreNames.contains("receipts")) request.result.createObjectStore("receipts", { keyPath: "transaction_id" }); };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade local finance storage.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  }); return connection;
}
function read<T>(request: IDBRequest<T>) { return new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction) { return new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Finance storage failed.")); }); }
export async function deviceTransactions(page: number, filters: TransactionFilters = {}, query = "") {
  const value = transactionFilters.parse(filters), term = transactionQuery.parse(query).toLowerCase(), db = await database(), all = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll()), rows = all.filter((row) => (!value.kind || row.kind === value.kind) && (!value.currency || row.currency === value.currency) && (!value.from || row.transaction_date >= value.from) && (!value.to || row.transaction_date <= value.to) && (!term || [row.description, row.category, row.notes].some((field) => field.toLowerCase().includes(term))));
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
  const db = await database(), tx = db.transaction(["transactions", "receipts"], "readwrite"), done = complete(tx), store = tx.objectStore("transactions"), old = await read<FinanceTransaction | undefined>(store.get(id));
  if (!old) { await done; throw new Error("Transaction not found."); } store.delete(id); tx.objectStore("receipts").delete(id); await done;
}

export async function deviceFinanceSummary(month: string) {
  const db = await database(), rows = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll());
  return summarizeTransactions(rows, month);
}

export async function deviceFinanceCategories(month: string) {
  const db = await database(), rows = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll());
  return summarizeCategories(rows, month);
}

export async function deviceFinanceBudgets(month: string) {
  const { start } = monthBounds(month), db = await database(), rows = await read<FinanceBudget[]>(db.transaction("budgets").objectStore("budgets").getAll()); return rows.filter((row) => row.month === start).sort((a, b) => a.currency.localeCompare(b.currency));
}
export async function deviceSaveBudget(month: string, input: { currency: string; limit_minor: number }) {
  const value = budgetInput.parse(input), { start } = monthBounds(month), db = await database(), tx = db.transaction("budgets", "readwrite"), done = complete(tx); tx.objectStore("budgets").put({ ...value, month: start, updated: new Date().toISOString() }); await done;
}
export async function deviceRemoveBudget(month: string, currency: string) {
  const value = budgetInput.shape.currency.parse(currency), { start } = monthBounds(month), db = await database(), tx = db.transaction("budgets", "readwrite"), done = complete(tx); tx.objectStore("budgets").delete([start, value]); await done;
}

export async function deviceFinanceTrend(month: string) {
  const db = await database(), rows = await read<FinanceTransaction[]>(db.transaction("transactions").objectStore("transactions").getAll()); return expenseTrend(rows, month);
}

export async function deviceReceipt(transactionId: string) {
  z.string().uuid().parse(transactionId); const db = await database(), row = await read<{ transaction_id: string; file_id: string } | undefined>(db.transaction("receipts").objectStore("receipts").get(transactionId)); return row ? { file_id: row.file_id } : null;
}
export async function deviceLinkReceipt(transactionId: string, fileId: string) {
  z.string().uuid().parse(transactionId); z.string().uuid().parse(fileId); const file = (await deviceList()).find((item) => item.id === fileId && item.kind === "File"); if (!file) throw new Error("File not found.");
  const db = await database(), tx = db.transaction(["transactions", "receipts"], "readwrite"), done = complete(tx), transaction = await read<FinanceTransaction | undefined>(tx.objectStore("transactions").get(transactionId));
  if (!transaction) { await done; throw new Error("Transaction not found."); } tx.objectStore("receipts").put({ transaction_id: transactionId, file_id: fileId }); await done;
}
export async function deviceUnlinkReceipt(transactionId: string) {
  z.string().uuid().parse(transactionId); const db = await database(), tx = db.transaction("receipts", "readwrite"), done = complete(tx); tx.objectStore("receipts").delete(transactionId); await done;
}
