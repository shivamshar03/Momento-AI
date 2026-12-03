import { z } from "zod";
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
