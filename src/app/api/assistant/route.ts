import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { recall } from "@/lib/server/ai";
import { searchSchema } from "@/lib/memory";
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req);
    return recall(user.id, searchSchema.parse(await req.json()).question);
  });
}
