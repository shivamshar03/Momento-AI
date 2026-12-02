import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { recall } from "@/lib/server/ai";
import { conversationQuestion } from "@/lib/conversations";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) {
  return handle(async () => {
    const { client, user } = await identity(req, "ai");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { data: conversation, error: lookupError } = await client.from("ai_conversations").select("id").eq("id", id).eq("owner", user.id).maybeSingle();
    if (lookupError) throw new HttpError(503, "Conversation could not be loaded.");
    if (!conversation) throw new HttpError(404, "Conversation not found.");
    const { data, error } = await client.from("ai_conversation_turns").select("id,question,answer,source_ids,created").eq("conversation_id", id).eq("owner", user.id).order("created", { ascending: false }).order("id", { ascending: false }).limit(200);
    if (error) throw new HttpError(503, "Conversation messages could not be loaded.");
    return data.reverse();
  }, req);
}
export function POST(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req);
    const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { question } = z.object({ question: conversationQuestion }).parse(await req.json());
    const { data: conversation, error: lookupError } = await client.from("ai_conversations").select("id").eq("id", id).eq("owner", user.id).maybeSingle();
    if (lookupError) throw new HttpError(503, "Conversation could not be loaded.");
    if (!conversation) throw new HttpError(404, "Conversation not found.");
    const { data: turns, error: readError } = await client.from("ai_conversation_turns").select("question,answer").eq("conversation_id", id).eq("owner", user.id).order("created", { ascending: false }).order("id", { ascending: false }).limit(8);
    if (readError) throw new HttpError(503, "Conversation context could not be loaded.");
    const result = await recall(user.id, question, "recall", turns.reverse());
    const answer = z.string().trim().min(1).max(24000).parse(result.answer);
    const { data, error } = await client.from("ai_conversation_turns").insert({ conversation_id: id, owner: user.id, question, answer, source_ids: result.sources.map((source) => source.id) }).select("id,question,answer,source_ids,created").single();
    if (error) throw new HttpError(503, "Answer generated but could not be saved. Please retry.");
    // The turn is durable even if updating the list's ordering fails.
    await client.from("ai_conversations").update({ updated: new Date().toISOString() }).eq("id", id).eq("owner", user.id);
    return { ...data, ai_proposals: result.aiProposals ?? [] };
  }, req);
}
