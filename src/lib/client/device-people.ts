import { personInput, personRecord, interactionInput, type Person, type PersonInput, type Interaction, type InteractionInput } from "../people";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open("memento-people-v1", 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("people")) db.createObjectStore("people", { keyPath: "id" });
      if (!db.objectStoreNames.contains("interactions")) db.createObjectStore("interactions", { keyPath: "id" }).createIndex("person", "person_id");
    };
    request.onblocked = () => { blocked = true; connection = undefined; reject(new Error("Close other Memento tabs to upgrade local people storage, then retry.")); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => { request.result.close(); connection = undefined; }; resolve(request.result); };
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}
function read<T>(request: IDBRequest<T>): Promise<T> { return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction): Promise<void> { return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("People storage failed.")); }); }
export async function devicePeople(query: string, page: number) {
  const db = await database(), people = await read<Person[]>(db.transaction("people").objectStore("people").getAll());
  const matches = people.filter((person) => person.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a, b) => b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id));
  return { items: matches.slice(page * 20, page * 20 + 20).map((person) => personRecord.parse(person)), nextPage: matches.length > (page + 1) * 20 ? page + 1 : null };
}
export async function deviceSavePerson(input: PersonInput, id?: string): Promise<Person> {
  // Device contact consent permits local search only; no provider is contacted.
  const value = personInput.parse(input), db = await database(), tx = db.transaction("people", "readwrite"), done = complete(tx), store = tx.objectStore("people");
  const previous = id ? await read<Person | undefined>(store.get(id)) : undefined;
  if (id && !previous) { await done; throw new Error("Person not found."); }
  const now = new Date().toISOString(), person: Person = { ...value, id: id || crypto.randomUUID(), created: previous?.created || now, updated: now };
  store.put(person); await done; return person;
}
export async function deviceRemovePerson(id: string) {
  const db = await database(), tx = db.transaction(["people", "interactions"], "readwrite"), done = complete(tx);
  tx.objectStore("people").delete(id);
  const interactions = tx.objectStore("interactions"), cursor = interactions.index("person").openKeyCursor(IDBKeyRange.only(id));
  cursor.onsuccess = () => { const row = cursor.result; if (row) { interactions.delete(row.primaryKey); row.continue(); } };
  await done;
}
export async function deviceInteractions(personId: string): Promise<Interaction[]> {
  const db = await database(), tx = db.transaction(["people", "interactions"]);
  const person = await read<Person | undefined>(tx.objectStore("people").get(personId));
  if (!person) throw new Error("Person not found.");
  const rows = await read<Interaction[]>(tx.objectStore("interactions").index("person").getAll(personId));
  return rows.sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || a.id.localeCompare(b.id)).slice(0, 100);
}
export async function deviceSaveInteraction(personId: string, input: InteractionInput, id?: string): Promise<Interaction> {
  const value = interactionInput.parse(input), db = await database(), tx = db.transaction(["people", "interactions"], "readwrite"), done = complete(tx), store = tx.objectStore("interactions");
  const person = await read<Person | undefined>(tx.objectStore("people").get(personId));
  const previous = id ? await read<Interaction | undefined>(store.get(id)) : undefined;
  if (!person || (id && (!previous || previous.person_id !== personId))) { await done; throw new Error("Person or interaction not found."); }
  const now = new Date().toISOString(), interaction: Interaction = { ...value, id: id || crypto.randomUUID(), person_id: personId, created: previous?.created || now, updated: now };
  store.put(interaction); await done; return interaction;
}
export async function deviceRemoveInteraction(personId: string, id: string) {
  const db = await database(), tx = db.transaction("interactions", "readwrite"), done = complete(tx), store = tx.objectStore("interactions");
  const item = await read<Interaction | undefined>(store.get(id));
  if (!item || item.person_id !== personId) { await done; throw new Error("Interaction not found."); }
  store.delete(id); await done;
}

export async function deviceApprovedPeople(): Promise<Person[]> {
  const db = await database(), people = await read<Person[]>(db.transaction("people").objectStore("people").getAll());
  return people.map((person) => personRecord.parse(person)).filter((person) => person.allow_ai);
}
export async function devicePeopleNames(ids: string[]): Promise<{ id: string; name: string }[]> {
  if (!ids.length) return [];
  const db = await database(), people = await read<Person[]>(db.transaction("people").objectStore("people").getAll());
  const wanted = new Set(ids);
  return people.filter((person) => wanted.has(person.id)).map(({ id, name }) => ({ id, name }));
}

export async function devicePeopleSearch(query: string, page: number) {
  const result = await devicePeople(query, page);
  return { items: result.items.map(({ id, name, relationship }) => ({ id, name, relationship })), nextPage: result.nextPage };
}
