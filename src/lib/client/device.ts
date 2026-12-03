import { fileLimit, inputSchema, type Input, type Memory } from "../memory";
import { starterMemories } from "../seed";
import { inventoryInput, type Inventory, type InventoryInput } from "../inventory";

let connection: Promise<IDBDatabase> | undefined;
function open() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      let blocked = false;
      const opening = indexedDB.open("memento-workspace-v1", 2);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        if (!db.objectStoreNames.contains("memories")) {
          const records = db.createObjectStore("memories", { keyPath: "id" });
          starterMemories().forEach((item) => records.add(item));
        }
        if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
        if (!db.objectStoreNames.contains("inventory")) db.createObjectStore("inventory", { keyPath: "memory_id" });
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
export async function deviceRemove(id: string) {
  const db = await open(),
    tx = db.transaction(["memories", "files", "inventory"], "readwrite");
  const done = completed(tx);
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
  const value = inventoryInput.parse(input), db = await open(), tx = db.transaction(["memories", "inventory"], "readwrite"), done = completed(tx);
  const memory = await read<Memory | undefined>(tx.objectStore("memories").get(id));
  if (!memory || memory.kind !== "Item") { await done; throw new Error("Item not found."); }
  const record = { ...value, memory_id: id, updated: new Date().toISOString() };
  tx.objectStore("inventory").put(record); await done; return { ...record, persisted: true };
}

export async function deviceRemoveInventory(id: string): Promise<void> {
  const db = await open(), tx = db.transaction(["memories", "inventory"], "readwrite"), done = completed(tx);
  const memory = await read<Memory | undefined>(tx.objectStore("memories").get(id));
  if (!memory || memory.kind !== "Item") { await done; throw new Error("Item not found."); }
  tx.objectStore("inventory").delete(id); await done;
}
