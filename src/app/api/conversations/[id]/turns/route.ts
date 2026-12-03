import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { recall } from "@/lib/server/ai";
import { conversationQuestion, resolveAiSourceTitles } from "@/lib/conversations";
import { missingAiSourceColumn } from "@/lib/schema-compat";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) {
  return handle(async () => {
    const { client, user } = await identity(req, "ai");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { data: conversation, error: lookupError } = await client.from("ai_conversations").select("id").eq("id", id).eq("owner", user.id).maybeSingle();
    if (lookupError) throw new HttpError(503, "Conversation could not be loaded.");
    if (!conversation) throw new HttpError(404, "Conversation not found.");
    const newest = () => client.from("ai_conversation_turns").select("id,question,answer,source_ids,ai_source_ids,created").eq("conversation_id", id).eq("owner", user.id).order("created", { ascending: false }).order("id", { ascending: false }).limit(200);
    const current = await newest();
    let rows = current.data;
    if (current.error) {
      if (!missingAiSourceColumn(current.error)) throw new HttpError(503, "Conversation messages could not be loaded.");
      const legacy = await client.from("ai_conversation_turns").select("id,question,answer,source_ids,created").eq("conversation_id", id).eq("owner", user.id).order("created", { ascending: false }).order("id", { ascending: false }).limit(200);
      if (legacy.error) throw new HttpError(503, "Conversation messages could not be loaded.");
      rows = legacy.data.map((turn) => ({ ...turn, ai_source_ids: [] as string[] }));
    }
    if (!rows) throw new HttpError(503, "Conversation messages could not be loaded.");
    const ids = [...new Set(rows.flatMap((turn) => turn.ai_source_ids as string[]))].slice(0, 100);
    let titles: { id: string; title: string }[] = [];
    if (ids.length) {
      const resolved = await client.from("ai_memories").select("id,title").eq("owner", user.id).in("id", ids);
      if (resolved.error) throw new HttpError(503, "Conversation sources could not be loaded.");
      titles = resolved.data;
    }
    return rows.reverse().map(({ ai_source_ids, ...turn }) => ({ ...turn, ai_sources: resolveAiSourceTitles(ai_source_ids, titles) }));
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
    const base = { conversation_id: id, owner: user.id, question, answer, source_ids: result.sources.map((source) => source.id) };
    let inserted = await client.from("ai_conversation_turns").insert({ ...base, ai_source_ids: (result.aiSources ?? []).map((source) => source.id) }).select("id,question,answer,source_ids,created").single();
    let sourceHistoryAvailable = true;
    if (inserted.error && missingAiSourceColumn(inserted.error)) {
      sourceHistoryAvailable = false;
      inserted = await client.from("ai_conversation_turns").insert(base).select("id,question,answer,source_ids,created").single();
    }
    if (inserted.error) throw new HttpError(503, "Answer generated but could not be saved. Please retry.");
    // The turn is durable even if updating the list's ordering fails.
    await client.from("ai_conversations").update({ updated: new Date().toISOString() }).eq("id", id).eq("owner", user.id);
    return { ...inserted.data, ai_proposals: result.aiProposals ?? [], ai_update_proposals: result.aiUpdateProposals ?? [], ai_deletion_proposals: result.aiDeletionProposals ?? [], people_sources: result.peopleSources ?? [], ai_sources: result.aiSources ?? [], source_history_available: sourceHistoryAvailable };
  }, req);
}
