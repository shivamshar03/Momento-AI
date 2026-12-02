import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { interactionInput } from "@/lib/people";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const { data: person, error: personError } = await client.from("people").select("id").eq("owner", user.id).eq("id", id).maybeSingle();
  if (personError) throw new HttpError(503, "Person could not be loaded."); if (!person) throw new HttpError(404, "Person not found.");
  const { data, error } = await client.from("people_interactions").select("id,person_id,occurred_at,kind,notes,created,updated").eq("owner", user.id).eq("person_id", id).order("occurred_at", { ascending: false }).order("id").limit(100);
  if (error) throw new HttpError(503, "Interactions could not be loaded. Check workspace setup."); return data;
}, req); }
export function POST(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), input = interactionInput.parse(await req.json());
  const { data: person, error: personError } = await client.from("people").select("id").eq("owner", user.id).eq("id", id).maybeSingle();
  if (personError) throw new HttpError(503, "Person could not be loaded."); if (!person) throw new HttpError(404, "Person not found.");
  const { data, error } = await client.from("people_interactions").insert({ ...input, owner: user.id, person_id: id }).select("id,person_id,occurred_at,kind,notes,created,updated").single();
  if (error) throw new HttpError(503, "Interaction could not be saved."); return data;
}, req); }
