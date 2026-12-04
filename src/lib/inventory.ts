import { z } from "zod";
import type { Memory } from "./memory";
import { thirtyDayWindow } from "./calendar-date";
export const inventoryInput = z.object({
  location: z.string().trim().max(500),
  purchase_date: z.iso.date().nullable(),
  price_paise: z.number().int().min(0).max(999999999999).nullable(),
  serial_number: z.string().trim().max(200),
  warranty_until: z.iso.date().nullable(),
});
export type InventoryInput = z.infer<typeof inventoryInput>;
export type Inventory = InventoryInput & { memory_id: string; updated: string; persisted: boolean };
export function parseRupees(value: string): number | null {
  const text = value.trim(); if (!text) return null;
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) throw new Error("Enter a non-negative rupee amount with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (paise > 999999999999) throw new Error("Purchase price is too large.");
  return paise;
}
export function formatRupees(paise: number | null) { return paise === null ? "" : `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, "0")}`; }
export type InventoryLocationHistory = { id: string; old_location: string; new_location: string; changed_at: string };

/** Local 9 AM on a date, only when it is still in the future. */
export function futureDateAtNine(date: string | null, now = new Date()) {
  if (!date || !z.iso.date().safeParse(date).success || !Number.isFinite(now.getTime())) return null;
  const [year, month, day] = date.split("-").map(Number);
  const due = new Date(0); due.setFullYear(year, month - 1, day); due.setHours(9, 0, 0, 0);
  return Number.isFinite(due.getTime()) && due > now ? due : null;
}
/** Prepare a one-time expiry reminder; the user must review and save it. */
export function warrantyReminder(item: Pick<Memory, "title" | "collection">, expiry: string | null, now = new Date()) {
  const due = futureDateAtNine(expiry, now);
  if (!due || !item.title.trim()) return null;
  return { title: `Warranty expires: ${item.title.trim()}`.slice(0, 150), kind: "Reminder" as const, collection: item.collection, content: "One-time warranty expiry reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
}

export type UpcomingWarranty = { memory_id: string; title: string; warranty_until: string };
export function upcomingWarranties(memories: Memory[], inventory: Pick<Inventory, "memory_id" | "warranty_until">[], day: string) {
  const { start, end } = thirtyDayWindow(day), records = new Map(memories.filter((item) => item.kind === "Item").map((item) => [item.id, item])), rows: UpcomingWarranty[] = [];
  for (const detail of inventory) { const item = records.get(detail.memory_id), expiry = detail.warranty_until; if (item && expiry && expiry >= start && expiry < end) rows.push({ memory_id: item.id, title: item.title, warranty_until: expiry }); }
  rows.sort((a, b) => a.warranty_until.localeCompare(b.warranty_until) || a.memory_id.localeCompare(b.memory_id)); return { items: rows.slice(0, 5), more: rows.length > 5 };
}
