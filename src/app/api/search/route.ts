import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { retrieve, retrievePage } from "@/lib/server/ai";
import { z } from "zod";
import { pagedSearchRequestSchema, searchRequestSchema } from "@/lib/memory";
export function GET(req: Request) {
  return handle(async () => {
    const { user } = await identity(req);
    const params = new URL(req.url).searchParams;
    const { question, kind, collection } = searchRequestSchema.parse({
      question: params.get("q"), kind: params.get("kind") || undefined, collection: params.get("collection") || undefined,
    });
    // Preserve the original array response for existing API clients.
    if (!params.has("page")) return retrieve(user.id, question, { kind, collection });
    const page = z.coerce.number().int().min(0).max(10000).parse(params.get("page"));
    const semantic = z.enum(["0", "1"]).optional().parse(params.get("semantic") ?? undefined) !== "0";
    return retrievePage(user.id, question, { kind, collection }, page, semantic);
  }, req);
}

/** Body-based search avoids placing private search text in the URL. */
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req);
    const { question, kind, collection, page, semantic } = pagedSearchRequestSchema.parse(await req.json());
    return retrievePage(user.id, question, { kind, collection }, page, semantic);
  }, req);
}
