import { identity } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { retrieve } from "@/lib/server/ai";
import { searchSchema } from "@/lib/memory";
export function GET(req: Request) {
  return handle(async () => {
    const { user } = await identity(req);
    const { question } = searchSchema.parse({
      question: new URL(req.url).searchParams.get("q"),
    });
    return retrieve(user.id, question);
  }, req);
}
