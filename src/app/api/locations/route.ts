import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { locationCreate } from "@/lib/locations";
export function GET(req: Request) { return handle(async () => {
  const { user, client } = await identity(req);
  const { data, error } = await client.from("inventory_locations").select("id,parent_id,name,created,updated").eq("owner", user.id).order("created", { ascending: true }).order("id").limit(500);
  if (error) throw new HttpError(503, "Locations could not be loaded. Check database setup."); return data;
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable"), value = locationCreate.parse(await req.json());
  const { data, error } = await client.from("inventory_locations").insert({ ...value, owner: user.id }).select("id,parent_id,name,created,updated").single();
  if (error?.code === "23503") throw new HttpError(400, "Parent location is unavailable.");
  if (error) throw new HttpError(503, "Location could not be saved. Check database setup."); return data;
}, req); }
