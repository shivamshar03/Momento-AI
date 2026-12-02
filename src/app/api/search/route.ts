import { identity } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { retrieve } from "@/lib/server/ai";
import { searchRequestSchema } from "@/lib/memory";
export function GET(req: Request) {
  return handle(async () => {
    const { user } = await identity(req);
    const params = new URL(req.url).searchParams;
    const { question, kind, collection } = searchRequestSchema.parse({
      question: params.get("q"), kind: params.get("kind") || undefined, collection: params.get("collection") || undefined,
    });
    return retrieve(user.id, question, { kind, collection });
  }, req);
}
