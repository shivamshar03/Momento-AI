import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { calendarDate } from "@/lib/calendar-date";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), params = new URL(req.url).searchParams, day = calendarDate.parse(params.get("day")), page = z.coerce.number().int().min(0).max(10000).parse(params.get("page") || 0);
  const { data, error } = await client.from("journal_entries").select("id,title,entry_date,content,mood,created,updated").eq("owner", user.id).eq("entry_date", day).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Journal entries for this date are unavailable."); return { items: data.slice(0,25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
