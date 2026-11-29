import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handle, protectMutation } from "@/lib/server/http";
import { preferencesSchema } from "@/lib/account";
import { mailbox } from "@/lib/server/gmail";
import { seal } from "@/lib/server/secrets";
import { providerBase } from "@/lib/server/providers";

const changes = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("preferences"),
    preferences: preferencesSchema,
  }),
  z.object({
    action: z.literal("ai"),
    provider: z.string().max(50),
    model: z.string().trim().min(1).max(200),
    key: z.string().trim().min(1).max(4096),
  }),
  z.object({
    action: z.literal("gmail"),
    address: z.email().max(254),
    password: z
      .string()
      .transform((v) => v.replace(/\s/g, ""))
      .pipe(
        z.string().length(16, "Enter the 16-character Google app password."),
      ),
  }),
  z.object({
    action: z.literal("emailOptions"),
    activity: z.boolean(),
    due: z.boolean(),
  }),
  z.object({ action: z.literal("disconnectAi") }),
  z.object({ action: z.literal("disconnectGmail") }),
]);
export function PATCH(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user, access } = await identity(req);
    const owner = user.id,
      sql = db();
    const data = changes.parse(await req.json());
    switch (data.action) {
      case "preferences":
        await sql`update memento_jobs.accounts set preferences=${sql.json(data.preferences)} where owner=${owner}`;
        break;
      case "ai":
        if (!access.ai) throw new HttpError(403, "AI access is disabled.");
        providerBase(data.provider);
        await sql`update memento_jobs.accounts set provider=${data.provider},model=${data.model},
          api_secret=${seal(data.key, owner + ":ai:" + data.provider)} where owner=${owner} and active and ai`;
        break;
      case "gmail": {
        if (!access.gmail)
          throw new HttpError(403, "Gmail access is disabled.");
        const secret = seal(data.password, owner + ":gmail");
        try {
          await mailbox(data.address, data.password).verify();
        } catch {
          throw new HttpError(
            422,
            "Gmail could not verify this address and app password.",
          );
        }
        await sql`update memento_jobs.accounts set gmail_address=${data.address},gmail_secret=${secret},
          gmail_connection=gen_random_uuid() where owner=${owner} and active and gmail`;
        break;
      }
      case "emailOptions":
        if (!access.gmail)
          throw new HttpError(403, "Gmail access is disabled.");
        await sql`update memento_jobs.accounts set email_activity=${data.activity},email_due=${data.due} where owner=${owner}`;
        break;
      case "disconnectAi":
        await sql`update memento_jobs.accounts set api_secret=null,provider=null,model=null where owner=${owner}`;
        break;
      case "disconnectGmail":
        await sql`update memento_jobs.accounts set gmail_secret=null,gmail_address=null,gmail_connection=null where owner=${owner}`;
        break;
    }
    return { saved: true };
  }, req);
}
