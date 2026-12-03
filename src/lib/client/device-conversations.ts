import { conversationQuestion, conversationSearch, conversationTitle, resolveAiSourceTitles, resolvePeopleSourceNames, type Conversation, type ConversationTurn } from "../conversations";
import { searchMemories, type Memory } from "../memory";
import { selectRelevantAiMemories, type AiMemory } from "../ai-memory";
import { deviceAiMemoryTitles } from "./device-ai-memories";
import { devicePeopleNames } from "./device-people";
import { selectRelevantPeople, personRecallText, type Person } from "../people";

type StoredTurn = ConversationTurn & { ai_source_ids?: string[]; people_source_ids?: string[] };
type StoredConversation = Conversation & { turns: StoredTurn[] };
let opening: Promise<IDBDatabase> | undefined;
function database() {
  if (!opening) opening = new Promise((resolve, reject) => {
    const request = indexedDB.open("memento-conversations-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("conversations", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = undefined; reject(request.error); };
  });
  return opening;
}
function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
}
function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error("Conversation storage failed.")); });
}
function summary({ id, title, created, updated }: StoredConversation): Conversation { return { id, title, created, updated }; }
export async function deviceConversations(query = ""): Promise<Conversation[]> {
  const term = conversationSearch.parse(query).toLocaleLowerCase(), db = await database();
  const rows = await read<StoredConversation[]>(db.transaction("conversations").objectStore("conversations").getAll());
  return rows.filter((row) => !term || [row.title, ...row.turns.flatMap((turn) => [turn.question, turn.answer])].some((value) => value.toLocaleLowerCase().includes(term))).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 100).map(summary);
}
export async function deviceCreateConversation(title: string): Promise<Conversation> {
  const db = await database(), now = new Date().toISOString();
  const row: StoredConversation = { id: crypto.randomUUID(), title: conversationTitle.parse(title), created: now, updated: now, turns: [] };
  const tx = db.transaction("conversations", "readwrite"), complete = done(tx); tx.objectStore("conversations").add(row); await complete; return summary(row);
}
export async function deviceConversationTurns(id: string): Promise<ConversationTurn[]> {
  const db = await database(), row = await read<StoredConversation | undefined>(db.transaction("conversations").objectStore("conversations").get(id));
  if (!row) throw new Error("Conversation not found.");
  const turns = row.turns.slice(-200);
  const [titles, names] = await Promise.all([
    deviceAiMemoryTitles([...new Set(turns.flatMap((turn) => turn.ai_source_ids || []))]),
    devicePeopleNames([...new Set(turns.flatMap((turn) => turn.people_source_ids || []))]),
  ]);
  return turns.map(({ ai_source_ids, people_source_ids, ...turn }) => ({ ...turn, ai_sources: resolveAiSourceTitles(ai_source_ids || [], titles), people_sources: resolvePeopleSourceNames(people_source_ids || [], names) }));
}
export async function deviceRenameConversation(id: string, title: string): Promise<Conversation> {
  const valid = conversationTitle.parse(title), db = await database(), tx = db.transaction("conversations", "readwrite"), complete = done(tx), store = tx.objectStore("conversations");
  const row = await read<StoredConversation | undefined>(store.get(id));
  if (!row) { await complete; throw new Error("Conversation not found."); }
  row.title = valid; row.updated = new Date().toISOString(); store.put(row); await complete; return summary(row);
}
export async function deviceDeleteConversation(id: string): Promise<void> {
  const db = await database(), tx = db.transaction("conversations", "readwrite"), complete = done(tx); tx.objectStore("conversations").delete(id); await complete;
}
export async function deviceAddTurn(id: string, value: string, memories: Memory[], approvedAiMemories: AiMemory[] = [], approvedPeople: Person[] = []): Promise<ConversationTurn> {
  const question = conversationQuestion.parse(value), db = await database(), tx = db.transaction("conversations", "readwrite"), complete = done(tx), store = tx.objectStore("conversations");
  const row = await read<StoredConversation | undefined>(store.get(id));
  if (!row) { await complete; throw new Error("Conversation not found."); }
  let sources = searchMemories(memories, question).slice(0, 4);
  const permitted = approvedAiMemories.filter((item) => item.include_in_ai);
  let aiMemories = selectRelevantAiMemories(permitted, question);
  let people = selectRelevantPeople(approvedPeople, question);
  // Only fall back to the previous question when the new one has no matches.
  if (!sources.length && !aiMemories.length && !people.length && row.turns.length) {
    const previous = row.turns[row.turns.length - 1].question;
    sources = searchMemories(memories, previous).slice(0, 4);
    aiMemories = selectRelevantAiMemories(permitted, previous);
    people = selectRelevantPeople(approvedPeople, previous);
  }
  const answer = sources.length === 1 && !aiMemories.length && !people.length ? sources[0].content || sources[0].title
    : !sources.length && aiMemories.length === 1 && !people.length ? aiMemories[0].content
    : !sources.length && !aiMemories.length && people.length === 1 ? personRecallText(people[0])
    : sources.length || aiMemories.length || people.length ? "Here are the closest matches in your workspace."
    : "I couldn’t find that in your memories. Try a name, place, or phrase you saved.";
  const turn: StoredTurn = { id: crypto.randomUUID(), question, answer, source_ids: sources.map((source) => source.id), ai_source_ids: aiMemories.map((source) => source.id), people_source_ids: people.map((source) => source.id), created: new Date().toISOString() };
  row.turns.push(turn); row.updated = turn.created; store.put(row); await complete;
  const { ai_source_ids: _ids, people_source_ids: _peopleIds, ...visible } = turn; void _ids; void _peopleIds;
  return { ...visible, ai_sources: aiMemories.map(({ id, title }) => ({ id, title })), people_sources: people.map(({ id, name }) => ({ id, name })) };
}
