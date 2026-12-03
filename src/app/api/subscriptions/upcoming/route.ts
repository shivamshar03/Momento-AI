import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { renewalWindow } from "@/lib/subscriptions";
export function GET(req: Request) { return handle(async () => {
  let window: { start: string; end: string }; try { window = renewalWindow(new URL(req.url).searchParams.get("day") || ""); } catch { throw new HttpError(400, "Enter a valid calendar date."); }
  const { client, user } = await identity(req), { data, error } = await client.from("subscriptions").select("id,name,renewal_date,amount_minor,currency,frequency").eq("owner", user.id).eq("cancelled", false).gte("renewal_date", window.start).lt("renewal_date", window.end).order("renewal_date").order("id").limit(6);
  if (error) throw new HttpError(503, "Upcoming subscriptions are unavailable. Check database setup."); return { items: data.slice(0, 5), more: data.length > 5 };
}, req); }
