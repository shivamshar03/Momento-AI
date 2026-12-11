import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { calendarDate } from "@/lib/calendar-date";

export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req);
  const day = calendarDate.parse(new URL(req.url).searchParams.get("day"));
  const { data, error } = await client.from("tasks").select("id,title,status,due_date").eq("owner", user.id).neq("status", "done").lt("due_date", day).order("due_date", { ascending: true }).order("id", { ascending: false }).limit(6);
  if (error) throw new HttpError(503, "Overdue tasks are unavailable. Check database setup.");
  return { items: data.slice(0, 5), more: data.length > 5 };
}, req); }
