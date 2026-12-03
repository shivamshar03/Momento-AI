import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { monthBounds } from "@/lib/finance";
export function GET(req: Request) { return handle(async () => {
  const month = new URL(req.url).searchParams.get("month") || "";
  let bounds: { start: string; end: string }; try { bounds = monthBounds(month); } catch { throw new HttpError(400, "Enter a valid calendar month."); }
  const { client } = await identity(req);
  const { data, error } = await client.rpc("memento_finance_monthly_summary", { p_start: bounds.start, p_end: bounds.end });
  if (error) throw new HttpError(503, "Monthly summary is unavailable. Check database setup."); return data;
}, req); }
