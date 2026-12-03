import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { budgetInput, monthBounds, currencies } from "@/lib/finance";
function month(req: Request) { try { return monthBounds(new URL(req.url).searchParams.get("month") || "").start; } catch { throw new HttpError(400, "Enter a valid calendar month."); } }
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), start = month(req), { data, error } = await client.from("finance_budgets").select("month,currency,limit_minor,updated").eq("owner", user.id).eq("month", start).order("currency");
  if (error) throw new HttpError(503, "Budgets are unavailable. Check database setup."); return data;
}, req); }
export function PUT(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), start = month(req), value = budgetInput.parse(await req.json()), updated = new Date().toISOString();
  const existing = await client.from("finance_budgets").update({ limit_minor: value.limit_minor, updated }).eq("owner", user.id).eq("month", start).eq("currency", value.currency).select("currency").maybeSingle();
  if (existing.error) throw new HttpError(503, "Budget could not be saved.");
  if (!existing.data) { const result = await client.from("finance_budgets").insert({ ...value, month: start, owner: user.id, updated }); if (result.error?.code === "23505") throw new HttpError(409, "Budget changed in another session. Refresh and retry."); if (result.error) throw new HttpError(503, "Budget could not be saved."); }
  return { saved: true };
}, req); }
export function DELETE(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), start = month(req), currency = z.enum(currencies).parse(new URL(req.url).searchParams.get("currency"));
  const { error } = await client.from("finance_budgets").delete().eq("owner", user.id).eq("month", start).eq("currency", currency); if (error) throw new HttpError(503, "Budget could not be deleted."); return { deleted: true };
}, req); }
