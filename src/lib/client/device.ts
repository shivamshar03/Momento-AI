import { fileLimit, inputSchema, type Input, type Memory } from "../memory";
import { starterMemories } from "../seed";
import { loanInput, dueLoans, type Loan, type LoanInput } from "../loans";
import { locationCreate, locationName, type Location } from "../locations";
import { inventoryInput, upcomingWarranties, type Inventory, type InventoryInput, type InventoryLocationHistory } from "../inventory";

let connection: Promise<IDBDatabase> | undefined;
function open() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      let blocked = false;
      const opening = indexedDB.open("memento-workspace-v1", 5);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        if (!db.objectStoreNames.contains("memories")) {
          const records = db.createObjectStore("memories", { keyPath: "id" });
          starterMemories().forEach((item) => records.add(item));
        }
        if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
        if (!db.objectStoreNames.contains("inventory")) db.createObjectStore("inventory", { keyPath: "memory_id" });
        if (!db.objectStoreNames.contains("inventory_history")) db.createObjectStore("inventory_history", { keyPath: "id" }).createIndex("memory", "memory_id");
        if (!db.objectStoreNames.contains("loans")) db.createObjectStore("loans", { keyPath: "id" }).createIndex("memory", "memory_id");
        if (!db.objectStoreNames.contains("locations")) db.createObjectStore("locations", { keyPath: "id" }).createIndex("parent", "parent_id");
      };
      opening.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade local workspace storage, then retry.")); };
      opening.onsuccess = () => { if (blocked) { opening.result.close(); return; } opening.result.onversionchange = () => { opening.result.close(); connection = undefined; }; resolve(opening.result); };
      opening.onerror = () => {
        connection = undefined;
        reject(opening.error);
      };
    });
  return connection;
}
function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function completed(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? new Error("Storage update was interrupted."));
  });
}
export async function deviceList(): Promise<Memory[]> {
  const db = await open();
  return read(db.transaction("memories").objectStore("memories").getAll());
}
export async function deviceSave(input: Input, id?: string, file?: File) {
  const value = inputSchema.parse(input);
  if (file && file.size > fileLimit)
    throw new Error("Choose a file under 4 MB.");
  const db = await open(),
    tx = db.transaction(["memories", "files", "inventory"], "readwrite");
  const done = completed(tx),
    store = tx.objectStore("memories");
  const previous: Memory | undefined = id
    ? await read(store.get(id))
    : undefined;
  if (id && !previous) { await done; throw new Error("This memory has been removed."); }
  if (previous?.kind === "Item" && value.kind !== "Item") {
    const detail = await read<Inventory | undefined>(tx.objectStore("inventory").get(previous.id));
    if (detail) { await done; throw new Error("Remove inventory details before changing the record type."); }
  }
  const now = new Date().toISOString();
  const item: Memory = {
    ...value,
    id: id ?? crypto.randomUUID(),
    created: previous?.created ?? now,
    updated: now,
    filename: file?.name ?? previous?.filename ?? null,
  };
  if (item.kind === "File" && !item.filename)
    throw new Error("Choose a file to attach.");
  store.put(item);
  if (file) tx.objectStore("files").put(file, item.id);
  await done;
  return item;
}
function deleteLoans(tx: IDBTransaction, id: string) {
  const loans = tx.objectStore("loans"), cursor = loans.index("memory").openKeyCursor(IDBKeyRange.only(id));
  cursor.onsuccess = () => { const row = cursor.result; if (row) { loans.delete(row.primaryKey); row.continue(); } };
}
function deleteInventoryHistory(tx: IDBTransaction, id: string) {
  const history = tx.objectStore("inventory_history"), cursor = history.index("memory").openKeyCursor(IDBKeyRange.only(id));
  cursor.onsuccess = () => { const row = cursor.result; if (row) { history.delete(row.primaryKey); row.continue(); } };
}
export async function deviceRemove(id: string) {
  const db = await open(),
    tx = db.transaction(["memories", "files", "inventory", "inventory_history", "loans"], "readwrite");
  const done = completed(tx);
  deleteInventoryHistory(tx, id); deleteLoans(tx, id);
  tx.objectStore("inventory").delete(id);
  tx.objectStore("files").delete(id);
  tx.objectStore("memories").delete(id);
  await done;
}
export async function deviceFile(id: string): Promise<File | undefined> {
  const db = await open();
  return read(db.transaction("files").objectStore("files").get(id));
}

export async function deviceInventory(id: string): Promise<Inventory> {
  const db = await open(), tx = db.transaction(["memories", "inventory"]);
  const memory = await read<Memory | undefined>(tx.objectStore("memories").get(id));
  if (!memory || memory.kind !== "Item") throw new Error("Item not found.");
  const stored = await read<Inventory | undefined>(tx.objectStore("inventory").get(id));
  return stored ? { ...stored, persisted: true } : { memory_id: id, location: "", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, updated: memory.updated, persisted: false };
}
export async function deviceSaveInventory(id: string, input: InventoryInput): Promise<Inventory> {
  const value = inventoryInput.parse(input), db = await open(), tx = db.transaction(["memories", "inventory", "inventory_history"], "readwrite"), done = completed(tx);
  const memory = await read<Memory | undefined>(tx.objectStore("memories").get(id));
  if (!memory || memory.kind !== "Item") { await done; throw new Error("Item not found."); }
  const previous = await read<Inventory | undefined>(tx.objectStore("inventory").get(id));
  const record = { ...value, memory_id: id, updated: new Date().toISOString() };
  if ((previous?.location || "") !== value.location) tx.objectStore("inventory_history").add({ id: crypto.randomUUID(), memory_id: id, old_location: previous?.location || "", new_location: value.location, changed_at: record.updated });
  tx.objectStore("inventory").put(record); await done; return { ...record, persisted: true };
}

export async function deviceRemoveInventory(id: string): Promise<void> {
  const db = await open(), tx = db.transaction(["memories", "inventory", "inventory_history", "loans"], "readwrite"), done = completed(tx);
  const memory = await read<Memory | undefined>(tx.objectStore("memories").get(id));
  if (!memory || memory.kind !== "Item") { await done; throw new Error("Item not found."); }
  deleteLoans(tx, id); deleteInventoryHistory(tx, id); tx.objectStore("inventory").delete(id); await done;
}

export async function deviceInventoryHistory(id: string): Promise<InventoryLocationHistory[]> {
  const db = await open(), tx = db.transaction(["memories", "inventory_history"]);
  const memory = await read<Memory | undefined>(tx.objectStore("memories").get(id));
  if (!memory || memory.kind !== "Item") throw new Error("Item not found.");
  const rows = await read<(InventoryLocationHistory & { memory_id: string })[]>(tx.objectStore("inventory_history").index("memory").getAll(id));
  return rows.sort((a, b) => b.changed_at.localeCompare(a.changed_at) || b.id.localeCompare(a.id)).slice(0, 50).map(({ memory_id: _memoryId, ...history }) => { void _memoryId; return history; });
}

export async function deviceLocations(): Promise<Location[]> {
  const db = await open(), rows = await read<Location[]>(db.transaction("locations").objectStore("locations").getAll());
  return rows.sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)).slice(0, 500);
}
export async function deviceCreateLocation(input: { name: string; parent_id: string | null }): Promise<Location> {
  const value = locationCreate.parse(input), db = await open(), tx = db.transaction("locations", "readwrite"), done = completed(tx), store = tx.objectStore("locations");
  if (value.parent_id && !(await read<Location | undefined>(store.get(value.parent_id)))) { await done; throw new Error("Parent location is unavailable."); }
  const now = new Date().toISOString(), item = { ...value, id: crypto.randomUUID(), created: now, updated: now };
  store.add(item); await done; return item;
}
export async function deviceRenameLocation(id: string, name: string): Promise<Location> {
  const value = locationName.parse(name), db = await open(), tx = db.transaction("locations", "readwrite"), done = completed(tx), store = tx.objectStore("locations"), item = await read<Location | undefined>(store.get(id));
  if (!item) { await done; throw new Error("Location not found."); }
  const updated = { ...item, name: value, updated: new Date().toISOString() }; store.put(updated); await done; return updated;
}
export async function deviceRemoveLocation(id: string): Promise<void> {
  const db = await open(), tx = db.transaction("locations", "readwrite"), done = completed(tx), store = tx.objectStore("locations");
  const item = await read<Location | undefined>(store.get(id));
  if (!item) { await done; throw new Error("Location not found."); }
  const children = await read<number>(store.index("parent").count(IDBKeyRange.only(id)));
  if (children) { await done; throw new Error("Delete child locations first."); }
  store.delete(id); await done;
}

export async function deviceLoans(memoryId: string): Promise<Loan[]> {
  const db = await open(), rows = await read<Loan[]>(db.transaction("loans").objectStore("loans").index("memory").getAll(memoryId));
  return rows.sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)).slice(0, 100);
}
export async function deviceSaveLoan(memoryId: string, input: LoanInput, id?: string): Promise<Loan> {
  const value = loanInput.parse(input), db = await open(), tx = db.transaction(["inventory", "loans"], "readwrite"), done = completed(tx), store = tx.objectStore("loans");
  const inventory = await read<Inventory | undefined>(tx.objectStore("inventory").get(memoryId));
  if (!inventory) { await done; throw new Error("Save item details before adding a lending record."); }
  const old = id ? await read<Loan | undefined>(store.get(id)) : undefined;
  if (id && (!old || old.memory_id !== memoryId)) { await done; throw new Error("Lending record not found."); }
  const now = new Date().toISOString(), item = { ...value, id: id || crypto.randomUUID(), memory_id: memoryId, created: old?.created || now, updated: now }; store.put(item); await done; return item;
}
export async function deviceRemoveLoan(memoryId: string, id: string): Promise<void> {
  const db = await open(), tx = db.transaction("loans", "readwrite"), done = completed(tx), store = tx.objectStore("loans"), item = await read<Loan | undefined>(store.get(id));
  if (!item || item.memory_id !== memoryId) { await done; throw new Error("Lending record not found."); } store.delete(id); await done;
}

export async function deviceUpcomingWarranties(day: string) {
  const db = await open(), tx = db.transaction(["memories", "inventory"]), records = await read<Memory[]>(tx.objectStore("memories").getAll()), details = await read<Inventory[]>(tx.objectStore("inventory").getAll());
  return upcomingWarranties(records, details, day);
}

export async function deviceDueLoans(day: string) {
  const db = await open(), tx = db.transaction(["memories", "loans"]), records = await read<Memory[]>(tx.objectStore("memories").getAll()), loans = await read<Loan[]>(tx.objectStore("loans").getAll());
  return dueLoans(records, loans, day);
}
