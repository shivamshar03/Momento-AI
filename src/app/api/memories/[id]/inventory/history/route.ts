import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { getMemory } from "@/lib/server/repository";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const record = await getMemory(user.id, id); if (record.kind !== "Item") throw new HttpError(404, "Item not found.");
  const { data, error } = await client.from("inventory_location_history").select("id,old_location,new_location,changed_at").eq("owner", user.id).eq("memory_id", id).order("changed_at", { ascending: false }).order("id", { ascending: false }).limit(50);
  if (error) throw new HttpError(503, "Location history is unavailable. Check database setup."); return data;
}, req); }
