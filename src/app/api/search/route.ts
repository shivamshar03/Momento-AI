import { identity } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { retrieve, retrievePage } from "@/lib/server/ai";
import { z } from "zod";
import { searchRequestSchema } from "@/lib/memory";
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
    return retrievePage(user.id, question, { kind, collection }, page);
  }, req);
}
