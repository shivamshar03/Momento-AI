import { identity } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { preferencesSchema, type Account } from "@/lib/account";
import { providers } from "@/lib/server/providers";
export function GET(req: Request) {
  return handle(async (): Promise<Account> => {
    const { user, access } = await identity(req);
    const [row] =
      await db()`select preferences,provider,model,gmail_address,email_activity,email_due
      from memento_jobs.accounts where owner=${user.id}`;
    const preferences = preferencesSchema.parse(row.preferences);
    return {
      name: preferences.name || user.email?.split("@")[0] || "My workspace",
      access,
      preferences,
      provider: row.provider,
      model: row.model,
      gmailAddress: row.gmail_address,
      emailActivity: row.email_activity,
      emailDue: row.email_due,
      providers: Array.from(providers().keys()),
      pushKey:
        process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT
          ? process.env.VAPID_PUBLIC_KEY || null
          : null,
    };
  });
}
