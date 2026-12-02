import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { conversationTitle, conversationSearch, conversationSearchPattern } from "@/lib/conversations";
import { missingConversationSearch, legacyPage } from "@/lib/schema-compat";
export function GET(req: Request) {
  return handle(async () => {
    const { client, user } = await identity(req, "ai");
    const query = conversationSearch.parse(new URL(req.url).searchParams.get("q") || "");
    // Keep the original array API for clients that do not request a page.
    const params = new URL(req.url).searchParams;
    let legacyPageNumber: number | undefined;
    if (params.has("page")) {
      const page = z.coerce.number().int().min(0).max(10000).parse(params.get("page"));
      const { data, error } = await client.rpc("memento_search_conversations", { p_query: query, p_offset: page * 20, p_limit: 21 });
      if (!error) return { items: data.slice(0, 20), nextPage: data.length > 20 ? page + 1 : null };
      if (!missingConversationSearch(error)) throw new HttpError(503, "Conversation search is unavailable. Check workspace setup.");
      legacyPageNumber = page;
    }
    if (!query) {
      const { data, error } = await client.from("ai_conversations").select("id,title,created,updated").eq("owner", user.id).order("updated", { ascending: false }).limit(100);
      if (error) throw new HttpError(503, "Conversations could not be loaded. Check workspace setup.");
      return legacyPageNumber === undefined ? data : legacyPage(data, legacyPageNumber);
    }
    const pattern = conversationSearchPattern(query);
    const [titles, questions, answers] = await Promise.all([
      client.from("ai_conversations").select("id,title,created,updated").eq("owner", user.id).ilike("title", pattern).order("updated", { ascending: false }).limit(100),
      client.from("ai_conversation_turns").select("conversation_id").eq("owner", user.id).ilike("question", pattern).order("created", { ascending: false }).limit(100),
      client.from("ai_conversation_turns").select("conversation_id").eq("owner", user.id).ilike("answer", pattern).order("created", { ascending: false }).limit(100),
    ]);
    if (titles.error || questions.error || answers.error) throw new HttpError(503, "Conversation search could not be completed.");
    const ids = [...new Set([...questions.data, ...answers.data].map((row) => row.conversation_id))];
    let matching = titles.data;
    if (ids.length) {
      const result = await client.from("ai_conversations").select("id,title,created,updated").eq("owner", user.id).in("id", ids).order("updated", { ascending: false }).limit(100);
      if (result.error) throw new HttpError(503, "Conversation search could not be completed.");
      matching = [...matching, ...result.data];
    }
    const rows = [...new Map(matching.map((row) => [row.id, row])).values()].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 100);
    return legacyPageNumber === undefined ? rows : legacyPage(rows, legacyPageNumber);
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
