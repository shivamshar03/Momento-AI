import { z } from "zod";
import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { recall } from "@/lib/server/ai";
import { searchSchema } from "@/lib/memory";
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "ai");
    const input = searchSchema
      .extend({ mode: z.enum(["recall", "brief"]).default("recall") })
      .parse(await req.json());
    return recall(user.id, input.question, input.mode);
  }, req);
}
