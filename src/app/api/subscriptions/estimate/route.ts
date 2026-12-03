import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
export function GET(req: Request) { return handle(async () => {
  const { client } = await identity(req), { data, error } = await client.rpc("memento_subscription_monthly_estimate");
  if (error) throw new HttpError(503, "Subscription estimates are unavailable. Check database setup."); return data;
}, req); }
