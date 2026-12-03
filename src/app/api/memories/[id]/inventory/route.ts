import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { getMemory } from "@/lib/server/repository";
import { inventoryInput } from "@/lib/inventory";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const record = await getMemory(user.id, id); if (record.kind !== "Item") throw new HttpError(404, "Item not found.");
  const { data, error } = await client.from("inventory_details").select("memory_id,location,purchase_date,price_paise,serial_number,warranty_until,updated").eq("owner", user.id).eq("memory_id", id).maybeSingle();
  if (error) throw new HttpError(503, "Item details are unavailable. Check database setup.");
  return data ? { ...data, persisted: true } : { memory_id: id, location: "", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, updated: record.updated, persisted: false };
}, req); }
export function PUT(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = inventoryInput.parse(await req.json());
  const record = await getMemory(user.id, id); if (record.kind !== "Item") throw new HttpError(404, "Item not found.");
  const updated = new Date().toISOString();
  let result = await client.from("inventory_details").update({ ...value, updated }).eq("owner", user.id).eq("memory_id", id).select("memory_id,location,purchase_date,price_paise,serial_number,warranty_until,updated").maybeSingle();
  if (result.error) throw new HttpError(503, "Item details could not be saved.");
  if (!result.data) result = await client.from("inventory_details").insert({ ...value, memory_id: id, owner: user.id, updated }).select("memory_id,location,purchase_date,price_paise,serial_number,warranty_until,updated").maybeSingle();
  if (result.error || !result.data) throw new HttpError(503, "Item details could not be saved. Refresh and retry."); return { ...result.data, persisted: true };
}, req); }

export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id);
  const record = await getMemory(user.id, id); if (record.kind !== "Item") throw new HttpError(404, "Item not found.");
  const { data, error } = await client.from("inventory_details").delete().eq("owner", user.id).eq("memory_id", id).select("memory_id").maybeSingle();
  if (error) throw new HttpError(503, "Item details could not be removed."); if (!data) throw new HttpError(404, "Item details not found."); return { deleted: true };
}, req); }
