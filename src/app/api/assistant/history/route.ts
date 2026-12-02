import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { historyInput } from "@/lib/history";
export function GET(req: Request) {
  return handle(async () => {
    const { client, user } = await identity(req, "ai");
    const { data, error } = await client.from("assistant_history").select("id,title,question,answer,source_ids,created,updated").eq("owner", user.id).order("updated", { ascending: false }).limit(100);
    if (error) throw new HttpError(503, "Assistant history could not be loaded.");
    return data;
  }, req);
}
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const value = historyInput.parse(await req.json());
    const { data, error } = await client.from("assistant_history").insert({ ...value, owner: user.id }).select("id,title,question,answer,source_ids,created,updated").single();
    if (error) throw new HttpError(503, "Assistant history could not be saved.");
    return data;
  }, req);
}
