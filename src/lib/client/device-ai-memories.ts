import { aiMemoryRequest, sameAiMemorySnapshot, selectRelevantAiMemories, type AiMemory, type AiMemoryInput, type AiMemoryVersion } from "../ai-memory";

type StoredAiMemory = AiMemory & { versions: AiMemoryVersion[] };
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open("memento-ai-memories-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("memories", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}
function read<T>(request: IDBRequest<T>): Promise<T> { return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction): Promise<void> { return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Memory storage failed.")); }); }
function publicMemory({ versions: _versions, ...memory }: StoredAiMemory): AiMemory { void _versions; return memory; }
export async function deviceAiMemoryPage(query: string, page: number) {
  const db = await database(), rows = await read<StoredAiMemory[]>(db.transaction("memories").objectStore("memories").getAll());
  const term = query.trim().toLocaleLowerCase();
  const matches = rows.filter((item) => [item.title, item.content, item.category, item.provenance].some((value) => value.toLocaleLowerCase().includes(term))).sort((a, b) => b.updated.localeCompare(a.updated));
  return { items: matches.slice(page * 20, page * 20 + 20).map(publicMemory), nextPage: matches.length > (page + 1) * 20 ? page + 1 : null };
}
export async function deviceSaveAiMemory(input: AiMemoryInput & { sensitive_acknowledged?: boolean }, id?: string, expected?: AiMemory): Promise<AiMemory> {
  // On a device, this approval only permits local search; no provider is contacted.
  const { sensitive_acknowledged: _acknowledged, ...value } = aiMemoryRequest.parse(input);
  void _acknowledged;
  const db = await database(), tx = db.transaction("memories", "readwrite"), done = complete(tx), store = tx.objectStore("memories");
  const previous = id ? await read<StoredAiMemory | undefined>(store.get(id)) : undefined;
  if (id && !previous) { await done; throw new Error("AI memory not found."); }
  if (expected && (!previous || previous.updated !== expected.updated || !sameAiMemorySnapshot(previous,expected))) { await done; throw new Error("This memory changed or is unavailable. Refresh before restoring."); }
  const now = new Date().toISOString();
  const versions = previous?.versions || [];
  if (previous && (Object.keys(value) as (keyof AiMemoryInput)[]).some((key) => previous[key] !== value[key])) {
    const { id: _id, created: _created, updated: _updated, versions: _versions, ...snapshot } = previous;
    void _id; void _created; void _updated; void _versions;
    versions.unshift({ ...snapshot, id: crypto.randomUUID(), changed_at: now });
  }
  const memory: StoredAiMemory = { ...value, id: id || crypto.randomUUID(), created: previous?.created || now, updated: now, versions };
  store.put(memory); await done; return publicMemory(memory);
}
export async function deviceAiMemoryVersions(id: string): Promise<AiMemoryVersion[]> {
  const db = await database(), row = await read<StoredAiMemory | undefined>(db.transaction("memories").objectStore("memories").get(id));
  if (!row) throw new Error("AI memory not found."); return row.versions.slice(0, 50);
}
export async function deviceRemoveAiMemory(id: string): Promise<void> {
  const db = await database(), tx = db.transaction("memories", "readwrite"), done = complete(tx); tx.objectStore("memories").delete(id); await done;
}

/** Return only records explicitly approved for local recall. */
export async function deviceApprovedAiMemories(): Promise<AiMemory[]> {
  const db = await database();
  const rows = await read<StoredAiMemory[]>(db.transaction("memories").objectStore("memories").getAll());
  return rows.filter((item) => item.include_in_ai).map(publicMemory);
}
export async function deviceRecallAiMemories(question: string): Promise<AiMemory[]> {
  return selectRelevantAiMemories(await deviceApprovedAiMemories(), question);
}
export async function deviceAiMemoryTitles(ids: string[]): Promise<{ id: string; title: string }[]> {
  if (!ids.length) return [];
  const db = await database();
  const rows = await read<StoredAiMemory[]>(db.transaction("memories").objectStore("memories").getAll());
  const wanted = new Set(ids);
  return rows.filter((item) => wanted.has(item.id)).map(({ id, title }) => ({ id, title }));
}
