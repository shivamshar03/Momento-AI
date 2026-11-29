"use server";
import { z } from "zod";
import { headers } from "next/headers";
import { authClient, HttpError } from "@/lib/server/auth";
import { runAction } from "@/lib/server/http";

async function authRedirectUrl() {
  const vercelHost =
    (process.env.VERCEL_ENV === "production" &&
      process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    process.env.VERCEL_URL;
  const origin =
    process.env.MEMENTO_SITE_URL?.trim() ||
    (vercelHost && `https://${vercelHost}`) ||
    (await headers()).get("origin");
  if (!origin) return undefined;
  try {
    const url = new URL("/auth/confirm", origin);
    if (
      url.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" && url.protocol === "http:")
    )
      throw new Error();
    if (url.username || url.password) throw new Error();
    return url.href;
  } catch {
    throw new HttpError(
      503,
      "Configure a valid application origin in MEMENTO_SITE_URL.",
      "configuration",
    );
  }
}

export async function signIn(
  mode: "login" | "register",
  email: string,
  password: string,
): Promise<{ error?: string; confirm?: boolean }> {
  if (
    !z.string().email().max(254).safeParse(email).success ||
    password.length < 8 ||
    password.length > 256
  )
    return {
      error: "Enter a valid email and a password with 8–256 characters.",
    };
  return runAction(
    mode === "register" ? "auth.signup" : "auth.sign_in",
    async () => {
      const client = await authClient();
      const result =
        mode === "register"
          ? await client.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: await authRedirectUrl() },
            })
          : await client.auth.signInWithPassword({ email, password });
      if (result.error) return { error: result.error.message };
      return { confirm: !result.data.session };
    },
  );
}
export async function signOut() {
  return runAction("auth.sign_out", async () => {
    const { error } = await (await authClient()).auth.signOut();
    if (error)
      throw new HttpError(502, "Sign out failed. Try again.", "auth_service");
  });
}

export async function requestPasswordReset(email: string) {
  if (!z.email().max(254).safeParse(email).success)
    return { error: "Enter a valid email address." };
  return runAction("auth.recovery", async () => {
    const { error } = await (
      await authClient()
    ).auth.resetPasswordForEmail(email, {
      redirectTo: await authRedirectUrl(),
    });
    return error
      ? { error: "Unable to request a reset. Try again shortly." }
      : {};
  });
}
export async function updatePassword(password: string) {
  if (password.length < 8 || password.length > 256)
    return { error: "Use 8–256 characters." };
  return runAction("auth.update_password", async () => {
    const client = await authClient();
    const { data } = await client.auth.getUser();
    if (!data.user)
      return {
        error:
          "Request a fresh password reset link and open it in this browser.",
      };
    const { error } = await client.auth.updateUser({ password });
    return error
      ? {
          error:
            "Password update failed. Try a different password or request a fresh link.",
        }
      : {};
  });
}
