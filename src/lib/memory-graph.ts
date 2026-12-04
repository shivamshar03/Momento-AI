import { collections, type Collection, type Memory } from "./memory";
export function collectionGraph(items: Memory[], collection: Collection, page: number) {
  if (!collections.includes(collection) || !Number.isInteger(page) || page < 0) throw new Error("Invalid graph selection.");
  const rows = items.filter((item) => item.collection === collection).sort((a, b) => b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id)), actualPage = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  const nodes = rows.slice(actualPage * 20, actualPage * 20 + 20).map((item, index, slice) => { const angle = 2 * Math.PI * index / slice.length - Math.PI / 2; return { item, x: 400 + 290 * Math.cos(angle), y: 260 + 195 * Math.sin(angle) }; });
  return { nodes, page: actualPage, total: rows.length, nextPage: rows.length > (actualPage + 1) * 20 ? actualPage + 1 : null };
}
