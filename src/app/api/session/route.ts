import { identity } from "@/lib/server/auth";
import { handle, inStage } from "@/lib/server/http";
import { preferencesSchema, type Account } from "@/lib/account";
import { providers } from "@/lib/server/providers";
export function GET(req: Request) {
  return handle(async (): Promise<Account> => {
    const { user, access, account: row } = await identity(req);
    const preferences = await inStage("session.preferences", () =>
      preferencesSchema.parse(row.preferences),
    );
    const availableProviders = await inStage("session.providers", () =>
      Array.from(providers().keys()),
    );
    return {
      userId: user.id,
      name: preferences.name || user.email?.split("@")[0] || "My workspace",
      access,
      preferences,
      provider: row.provider,
      model: row.model,
      gmailAddress: row.gmail_address,
      emailActivity: row.email_activity,
      emailDue: row.email_due,
      providers: availableProviders,
      pushKey:
        process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT
          ? process.env.VAPID_PUBLIC_KEY || null
          : null,
    };
  }, req);
}
