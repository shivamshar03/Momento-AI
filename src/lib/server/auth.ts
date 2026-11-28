import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { db } from "./db";
import { accessSchema, type Access } from "../account";
import { cookies } from "next/headers";

export const isManaged = () =>
  process.env.MEMENTO_MODE
    ? process.env.MEMENTO_MODE === "managed"
    : Boolean(
        process.env.SUPABASE_URL ||
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        process.env.DATABASE_URL,
      );
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function authClient(token?: string) {
  if (!isManaged())
    throw new HttpError(409, "This workspace uses device storage.");
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new HttpError(503, "Configure Supabase for this environment.");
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
  const client = await authClient(token);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user)
    throw new HttpError(401, "Sign in to open your workspace.");
  const [row] =
    await db()`select admin,active,writable,ai,gmail,push from memento_jobs.accounts where owner=${data.user.id}`;
  if (!row?.active)
    throw new HttpError(
      403,
      "Workspace access is suspended. Contact your administrator.",
    );
  const access = accessSchema.parse(row);
  if (feature && !access[feature])
    throw new HttpError(403, "Your administrator has disabled this feature.");
  return { client, user: data.user, access };
}
