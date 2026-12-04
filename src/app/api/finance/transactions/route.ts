import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { transactionInput, transactionFilters } from "@/lib/finance";
const fields = "id,kind,description,amount_minor,currency,category,transaction_date,notes,created,updated";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), params = new URL(req.url).searchParams, page = z.coerce.number().int().min(0).max(10000).parse(params.get("page") || 0), filters = transactionFilters.parse({ kind: params.get("kind") || undefined, currency: params.get("currency") || undefined, from: params.get("from") || undefined, to: params.get("to") || undefined });
  let query = client.from("finance_transactions").select(fields).eq("owner", user.id);
  if (filters.kind) query = query.eq("kind", filters.kind); if (filters.currency) query = query.eq("currency", filters.currency); if (filters.from) query = query.gte("transaction_date", filters.from); if (filters.to) query = query.lte("transaction_date", filters.to);
  const { data, error } = await query.order("transaction_date", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Transactions are unavailable. Check database setup.");
  return { items: data.slice(0, 25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), value = transactionInput.parse(await req.json());
  const { data, error } = await client.from("finance_transactions").insert({ ...value, owner: user.id }).select(fields).single();
  if (error) throw new HttpError(503, "Transaction could not be saved."); return data;
}, req); }
