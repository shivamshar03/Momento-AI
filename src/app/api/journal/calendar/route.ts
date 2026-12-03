import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { monthBounds } from "@/lib/finance";
export function GET(req: Request) { return handle(async () => {
  let bounds: { start: string; end: string }; try { bounds = monthBounds(new URL(req.url).searchParams.get("month") || ""); } catch { throw new HttpError(400, "Enter a valid calendar month."); }
  const { client } = await identity(req), { data, error } = await client.rpc("memento_journal_calendar_counts", { p_start: bounds.start, p_end: bounds.end });
  if (error) throw new HttpError(503, "Journal calendar counts are unavailable. Check database setup."); return data;
}, req); }
