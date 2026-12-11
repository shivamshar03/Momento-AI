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
