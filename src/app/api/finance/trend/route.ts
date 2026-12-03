import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { trendWindow } from "@/lib/finance";
export function GET(req: Request) { return handle(async () => {
  let bounds: { start: string; end: string }; try { bounds = trendWindow(new URL(req.url).searchParams.get("month") || ""); } catch { throw new HttpError(400, "Enter a supported month."); }
  const { client } = await identity(req), { data, error } = await client.rpc("memento_finance_expense_trend", { p_end: bounds.end });
  if (error) throw new HttpError(503, "Expense trend is unavailable. Check database setup."); return data;
}, req); }
