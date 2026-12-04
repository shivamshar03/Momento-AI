import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { renewalWindow } from "@/lib/subscriptions";
export function GET(req: Request) { return handle(async () => {
  let window: { start: string; end: string }; try { window = renewalWindow(new URL(req.url).searchParams.get("day") || ""); } catch { throw new HttpError(400, "Enter a valid calendar date."); }
  const { client } = await identity(req), { data, error } = await client.rpc("memento_upcoming_warranties", { p_start: window.start, p_end: window.end });
  if (error) throw new HttpError(503, "Upcoming warranties are unavailable. Check database setup."); return { items: data.slice(0, 5), more: data.length > 5 };
}, req); }
