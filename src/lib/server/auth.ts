import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { databaseUrl } from "./db";
import { HttpError, inStage } from "./http";
import { loadAccount } from "./accounts";
import { accessSchema, type Access } from "../account";
import { cookies } from "next/headers";

export const isManaged = () =>
  process.env.MEMENTO_MODE
    ? process.env.MEMENTO_MODE === "managed"
    : Boolean(
        process.env.SUPABASE_URL ||
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        databaseUrl(),
      );
export { HttpError };
export async function authClient(token?: string) {
  if (!isManaged())
    throw new HttpError(409, "This workspace uses device storage.");
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new HttpError(
      503,
      "Configure Supabase for this environment.",
      "configuration",
    );
  if (token)
    return createClient(url, key, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values)
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
          });
      },
    },
  });
}
export async function identity(request?: Request, feature?: keyof Access) {
  const token = request?.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  const client = await inStage("auth.client", () => authClient(token));
  const user = await inStage("auth.validate", async () => {
    const { data, error } = await client.auth.getUser(token);
    if (error && (!error.status || error.status === 429 || error.status >= 500))
      throw new HttpError(
        503,
        "Authentication is temporarily unavailable. Please retry.",
        "auth_service",
      );
    if (error || !data.user)
      throw new HttpError(401, "Sign in to open your workspace.");
    return data.user;
  });
  const account = await loadAccount(user.id);
  if (!account.active)
    throw new HttpError(
      403,
      "Workspace access is suspended. Contact your administrator.",
    );
  const access = await inStage("account.validate", () =>
    accessSchema.parse(account),
  );
  if (feature && !access[feature])
    throw new HttpError(403, "Your administrator has disabled this feature.");
  return { client, user, access, account };
}
