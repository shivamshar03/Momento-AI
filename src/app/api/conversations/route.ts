import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { conversationTitle } from "@/lib/conversations";
export function GET(req: Request) {
  return handle(async () => {
    const { client, user } = await identity(req, "ai");
    const { data, error } = await client.from("ai_conversations").select("id,title,created,updated").eq("owner", user.id).order("updated", { ascending: false }).limit(100);
    if (error) throw new HttpError(503, "Conversations could not be loaded. Check workspace setup.");
    return data;
  }, req);
}
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const { title } = z.object({ title: conversationTitle }).parse(await req.json());
    const { data, error } = await client.from("ai_conversations").insert({ owner: user.id, title }).select("id,title,created,updated").single();
    if (error) throw new HttpError(503, "Conversation could not be created.");
    return data;
  }, req);
}
