import { z } from "zod";
import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { snoozeReminder } from "@/lib/server/repository";

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "writable");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { minutes, due } = z.object({
      minutes: z.union([z.literal(10), z.literal(20)]),
      due: z.string().datetime(),
    }).parse(await req.json());
    return snoozeReminder(user.id, id, minutes, due);
  }, req);
}
