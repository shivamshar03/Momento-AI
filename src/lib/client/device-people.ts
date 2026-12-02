import { personInput, type Person, type PersonInput } from "../people";
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open("memento-people-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("people", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}
function read<T>(request: IDBRequest<T>): Promise<T> { return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function complete(tx: IDBTransaction): Promise<void> { return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("People storage failed.")); }); }
export async function devicePeople(query: string, page: number) {
  const db = await database(), people = await read<Person[]>(db.transaction("people").objectStore("people").getAll());
  const matches = people.filter((person) => person.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a, b) => b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id));
  return { items: matches.slice(page * 20, page * 20 + 20), nextPage: matches.length > (page + 1) * 20 ? page + 1 : null };
}
export async function deviceSavePerson(input: PersonInput, id?: string): Promise<Person> {
  const value = personInput.parse(input), db = await database(), tx = db.transaction("people", "readwrite"), done = complete(tx), store = tx.objectStore("people");
  const previous = id ? await read<Person | undefined>(store.get(id)) : undefined;
  if (id && !previous) { await done; throw new Error("Person not found."); }
  const now = new Date().toISOString(), person: Person = { ...value, id: id || crypto.randomUUID(), created: previous?.created || now, updated: now };
  store.put(person); await done; return person;
}
export async function deviceRemovePerson(id: string) { const db = await database(), tx = db.transaction("people", "readwrite"), done = complete(tx); tx.objectStore("people").delete(id); await done; }
