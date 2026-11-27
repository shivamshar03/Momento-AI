import { fileLimit, inputSchema, type Input, type Memory } from "../memory";
import { starterMemories } from "../seed";

let connection: Promise<IDBDatabase> | undefined;
function open() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open("memento-workspace-v1", 1);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        const records = db.createObjectStore("memories", { keyPath: "id" });
        db.createObjectStore("files");
        starterMemories().forEach((item) => records.add(item));
      };
      opening.onsuccess = () => resolve(opening.result);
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
    tx = db.transaction(["memories", "files"], "readwrite");
  const done = completed(tx),
    store = tx.objectStore("memories");
  const previous: Memory | undefined = id
    ? await read(store.get(id))
    : undefined;
  if (id && !previous) throw new Error("This memory has been removed.");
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
    tx = db.transaction(["memories", "files"], "readwrite");
  const done = completed(tx);
  tx.objectStore("files").delete(id);
  tx.objectStore("memories").delete(id);
  await done;
}
export async function deviceFile(id: string): Promise<File | undefined> {
  const db = await open();
  return read(db.transaction("files").objectStore("files").get(id));
}
