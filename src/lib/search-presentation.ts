import { navigationGroups } from "./navigation";

/** Literal matching keeps user-provided search text out of regular expressions. */
export function searchTitleSegments(title: string, query: string) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [{ text: title, match: false }];
  const lower = title.toLocaleLowerCase();
  // Case mappings can change string length; avoid slicing at inaccurate offsets.
  if (lower.length !== title.length || needle.length !== query.trim().length) return [{ text: title, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  let offset = 0, index = lower.indexOf(needle);
  while (index !== -1) {
    if (index > offset) parts.push({ text: title.slice(offset, index), match: false });
    parts.push({ text: title.slice(index, index + needle.length), match: true });
    offset = index + needle.length; index = lower.indexOf(needle, offset);
  }
  if (offset < title.length) parts.push({ text: title.slice(offset), match: false });
  return parts.length ? parts : [{ text: title, match: false }];
}
export function searchResultIndex(current: number, key: string, count: number) {
  if (count < 1) return -1;
  if (key === "ArrowDown") return current < 0 ? 0 : Math.min(current + 1, count - 1);
  if (key === "ArrowUp") return current < 0 ? -1 : Math.max(current - 1, 0);
  if (key === "Home" && current >= 0) return 0;
  if (key === "End" && current >= 0) return count - 1;
  return -1;
}

export type SearchCommand = { id: string; label: string; group: "Navigate" | "Create"; view?: string };
/** Commands share the actual navigation destinations and respect workspace permissions. */
export function searchCommands(query: string, access: { writable: boolean; ai: boolean }): SearchCommand[] {
  const destinations = navigationGroups.flatMap((group) => group.items)
    .filter((view) => access.ai || (view !== "Ask Memento" && view !== "AI memories"))
    .map((view): SearchCommand => ({
      id: view === "Ask Memento" ? "assistant" : view.toLowerCase().replaceAll(" ", "-"),
      label: view === "Ask Memento" ? "Open AI assistant" : `Go to ${view.toLowerCase()}`,
      group: "Navigate", view,
    }));
  const commands: SearchCommand[] = [...destinations, ...(access.writable ? [
    { id: "note", label: "Create note", group: "Create" as const },
    { id: "reminder", label: "Create reminder", group: "Create" as const },
    { id: "capture", label: "Open quick capture", group: "Create" as const },
  ] : [])];
  const term = query.trim().toLocaleLowerCase();
  return term ? commands.filter((command) => command.label.toLocaleLowerCase().includes(term)) : commands;
}
/** Only explicit record opens are remembered, and only for the current tab session. */
export function rememberSearch(previous: string[], query: string) {
  const value = query.trim();
  if (!value) return previous;
  const key = value.toLocaleLowerCase();
  return [value, ...previous.filter((entry) => entry.toLocaleLowerCase() !== key)].slice(0, 5);
}
export type ScopedSearchHistory = { scope: string; entries: string[] };
export function recentForScope(history: ScopedSearchHistory | null, scope: string | null) {
  return scope && history?.scope === scope ? history.entries : [];
}
export function rememberForScope(history: ScopedSearchHistory | null, scope: string, query: string): ScopedSearchHistory {
  return { scope, entries: rememberSearch(recentForScope(history, scope), query) };
}
/** Search accepts 120 UTF-16 code units; avoid cutting a surrogate pair. */
export function boundedSearchTerm(name: string) {
  return name.slice(0, 120).replace(/[\uD800-\uDBFF]$/, "");
}
