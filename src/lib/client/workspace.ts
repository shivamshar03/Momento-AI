import {
  defaults,
  deviceAccess,
  preferencesSchema,
  type Account,
  type Preferences,
} from "../account";
import { create } from "zustand";
import { deviceApprovedPeople } from "./device-people";
import { selectRelevantPeople, personRecallText } from "../people";
import { deviceRecallAiMemories } from "./device-ai-memories";
import { deviceList, deviceSave, deviceRemove, deviceFile } from "./device";
import { type Input, type Memory, searchMemories } from "../memory";
export async function json<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...options,
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok)
    throw Object.assign(
      new Error(
        body?.error || "The server is temporarily unavailable. Please retry.",
      ),
      {
        status: res.status,
        requestId: res.headers.get("x-request-id"),
      },
    );
  if (!body)
    throw new Error("The server returned an invalid response. Please retry.");
  return body;
}
type State = {
  account: Account | null;
  preferences: Preferences;
  access: Account["access"];
  items: Memory[];
  managed: boolean;
  name: string;
  ready: boolean;
  login: boolean;
  loading: boolean;
  load: (managed: boolean) => Promise<void>;
  save: (input: Input, id?: string, file?: File, expectedUpdated?: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
};
let pendingLoad: Promise<void> | undefined;
export const useWorkspace = create<State>((set, get) => ({
  account: null,
  preferences: defaults,
  access: deviceAccess,
  items: [],
  managed: false,
  name: "My workspace",
  ready: false,
  login: false,
  loading: false,
  load(managed) {
    if (pendingLoad) return pendingLoad;
    set({ managed, loading: true });
    pendingLoad = (async () => {
      try {
        if (managed) {
          const user = await json<Account>("/api/session", {
            signal: AbortSignal.timeout(30_000),
          });
          const items = await json<Memory[]>("/api/memories", {
            signal: AbortSignal.timeout(30_000),
          });
          set({
            items,
            name: user.name,
            account: user,
            preferences: user.preferences,
            access: user.access,
            login: false,
            ready: true,
          });
        } else {
          const parsed = preferencesSchema.safeParse(
            JSON.parse(localStorage.getItem("memento.preferences") || "{}"),
          );
          const preferences = parsed.success ? parsed.data : defaults;
          set({
            items: await deviceList(),
            ready: true,
            name: preferences.name || "My workspace",
            preferences,
            login: false,
          });
        }
      } catch (e) {
        if ((e as { status?: number }).status === 401) {
          set({
            login: true,
            ready: true,
            items: [],
            account: null,
            access: deviceAccess,
            preferences: defaults,
            name: "My workspace",
          });
          return;
        }
        if (managed)
          set({
            items: [],
            account: null,
            ready: false,
            login: false,
            access: deviceAccess,
            preferences: defaults,
            name: "My workspace",
          });
        throw e;
      }
    })().finally(() => {
      pendingLoad = undefined;
      set({ loading: false });
    });
    return pendingLoad;
  },
  async save(input, id, file, expectedUpdated) {
    let item: Memory;
    if (get().managed) {
      const form = new FormData();
      form.set("data", JSON.stringify(input));
      if (file) form.set("file", file);
      item = await json<Memory>(
        id ? "/api/memories/" + id : "/api/memories",
        file
          ? { method: "POST", body: form }
          : {
              method: id ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json", ...(expectedUpdated ? { "X-Memento-Updated": expectedUpdated } : {}) },
              body: JSON.stringify(input),
            },
      );
    } else item = await deviceSave(input, id, file);
    set((s) => ({ items: [item, ...s.items.filter((m) => m.id !== item.id)] }));
  },
  async remove(id) {
    if (get().managed) await json("/api/memories/" + id, { method: "DELETE" });
    else await deviceRemove(id);
    set((s) => ({ items: s.items.filter((m) => m.id !== id) }));
  },
}));
export async function download(item: Memory, managed: boolean) {
  const anchor = document.createElement("a");
  if (managed)
    anchor.href = (
      await json<{ url: string }>("/api/memories/" + item.id + "/file")
    ).url;
  else {
    const file = await deviceFile(item.id);
    if (!file) throw new Error("The attachment could not be found.");
    anchor.href = URL.createObjectURL(file);
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
  }
  anchor.download = item.filename || "attachment";
  anchor.click();
}
export async function ask(
  question: string,
  mode: "recall" | "brief" = "recall",
) {
  const { items, managed } = useWorkspace.getState();
  if (managed)
    return json<{ answer: string; sources: Memory[]; aiSources?: { id: string; title: string }[]; aiProposals?: Input[]; aiDeletionProposals?: { id: string; title: string; kind: string }[]; aiUpdateProposals?: { id: string; title: string; updated: string; draft: Input }[]; peopleSources?: { id: string; name: string }[] }>("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, mode }),
    });
  const sources = searchMemories(items, question).slice(0, 4);
  const aiMemories = useWorkspace.getState().preferences.aiMemoryEnabled ? await deviceRecallAiMemories(question) : [];
  const people = useWorkspace.getState().preferences.peopleAiEnabled ? selectRelevantPeople(await deviceApprovedPeople(), question) : [];
  return {
    answer: sources.length === 1 && !aiMemories.length && !people.length ? sources[0].content || sources[0].title
      : !sources.length && aiMemories.length === 1 && !people.length ? aiMemories[0].content
      : !sources.length && !aiMemories.length && people.length === 1 ? personRecallText(people[0])
      : sources.length || aiMemories.length || people.length ? "Here are the closest matches in your workspace."
      : "I couldn’t find that in your memories. Try a name, place, or phrase you saved.",
    sources,
    aiSources: aiMemories.map(({ id, title }) => ({ id, title })),
    peopleSources: people.map(({ id, name }) => ({ id, name })),
  };
}
