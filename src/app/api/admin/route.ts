import { z } from "zod";
import { accessSchema, preferencesSchema } from "@/lib/account";
import { HttpError, identity } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handle, protectMutation } from "@/lib/server/http";
export function GET(req: Request) {
  return handle(async () => {
    const { user } = await identity(req, "admin");
    const page = z.coerce
      .number()
      .int()
      .min(0)
      .max(100000)
      .parse(new URL(req.url).searchParams.get("page") || 0);
    const rows =
      await db()`select a.owner,u.email,a.admin,a.active,a.writable,a.ai,a.gmail,a.push,a.preferences
      from memento_jobs.accounts a join auth.users u on u.id=a.owner order by u.created_at,a.owner limit 26 offset ${page * 25}`;
    return {
      users: rows.slice(0, 25).map((r) => ({
        ...r,
        preferences: preferencesSchema.parse(r.preferences),
      })),
      next: rows.length > 25,
      self: user.id,
    };
  }, req);
}
export function PATCH(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "admin");
    const change = z
      .union([
        z.object({
          owner: z.uuid(),
          setting: accessSchema.keyof(),
          enabled: z.boolean(),
        }),
        z.object({ owner: z.uuid(), preferences: preferencesSchema }),
      ])
      .parse(await req.json());
    const { owner } = change;
    const sql = db();
    await sql.begin(async (tx) => {
      // Serialize changes to the actor and the target, including competing demotions.
      const rows = await tx`select owner,active,admin,preferences from memento_jobs.accounts
        where owner in (${user.id},${owner}) order by owner for update`;
      const actor = rows.find((r) => r.owner === user.id);
      if (!actor?.active || !actor.admin)
        throw new HttpError(403, "Administrator access required.");
      if (!rows.some((r) => r.owner === owner))
        throw new HttpError(404, "Account not found.");
      if ("preferences" in change) {
        // Administrators cannot change an account's AI-memory, people or AI-tool consent.
        const previous = rows.find((r) => r.owner === owner)?.preferences;
        const preferences = { ...change.preferences, aiMemoryEnabled: previous?.aiMemoryEnabled === true, aiMemorySemanticEnabled: previous?.aiMemorySemanticEnabled === true, aiMemoryAutoSuggest: previous?.aiMemoryAutoSuggest === true, peopleAiEnabled: previous?.peopleAiEnabled === true, aiToolsEnabled: previous?.aiToolsEnabled === true };
        await tx`update memento_jobs.accounts set preferences=${tx.json(preferences)} where owner=${owner}`;
        return;
      }
      const { setting, enabled } = change;
      if (
        user.id === owner &&
        (setting === "admin" || setting === "active") &&
        !enabled
      )
        throw new HttpError(
          400,
          "Another administrator must change your own administrative access.",
        );
      await tx`update memento_jobs.accounts set ${tx(setting)}=${enabled} where owner=${owner}`;
      if (!enabled && ["active", "gmail", "push"].includes(setting)) {
        const channel = setting === "gmail" ? "email" : setting;
        await tx`delete from memento_jobs.queue where owner=${owner} and (task=${channel} or ${setting === "active"})`;
      }
    });
    return { saved: true };
  }, req);
}
