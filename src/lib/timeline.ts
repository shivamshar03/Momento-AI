import type { Kind, Memory } from "./memory";
import { monthBounds } from "./finance";

/** Show creation events for currently loaded workspace records, in device-local time. */
export function timelinePage(items: Memory[], page: number, filter: { kind?: Kind; month?: string } = {}) {
  if (!Number.isInteger(page) || page < 0) throw new Error("Invalid timeline page.");
  if (filter.month) monthBounds(filter.month);
  const records = items.flatMap((item) => {
    if (filter.kind && item.kind !== filter.kind) return [];
    const date = new Date(item.created); if (!Number.isFinite(date.valueOf())) return [];
    const day = `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth()+1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    if (filter.month && !day.startsWith(`${filter.month}-`)) return [];
    return [{ item, day, timestamp: date.valueOf() }];
  }).sort((a, b) => b.timestamp - a.timestamp || a.item.id.localeCompare(b.item.id));
  const actualPage = Math.min(page, Math.max(0, Math.ceil(records.length / 25) - 1));
  return { items: records.slice(actualPage * 25, actualPage * 25 + 25), page: actualPage, nextPage: records.length > (actualPage + 1) * 25 ? actualPage + 1 : null, total: records.length };
}
