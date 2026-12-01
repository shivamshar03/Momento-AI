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
      minutes: z.number().int().min(1).max(1440),
      due: z.string().datetime(),
    }).parse(await req.json());
    return snoozeReminder(user.id, id, minutes, due);
  }, req);
}
