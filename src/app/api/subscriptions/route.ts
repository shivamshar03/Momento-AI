import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { subscriptionInput } from "@/lib/subscriptions";
const fields = "id,name,amount_minor,currency,frequency,renewal_date,cancelled,notes,created,updated";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), page = z.coerce.number().int().min(0).max(10000).parse(new URL(req.url).searchParams.get("page") || 0);
  const { data, error } = await client.from("subscriptions").select(fields).eq("owner", user.id).order("renewal_date", { ascending: true }).order("id", { ascending: true }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Subscriptions are unavailable. Check database setup."); return { items: data.slice(0,25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), value = subscriptionInput.parse(await req.json());
  const { data, error } = await client.from("subscriptions").insert({ ...value, owner: user.id }).select(fields).single(); if (error) throw new HttpError(503, "Subscription could not be saved."); return data;
}, req); }
