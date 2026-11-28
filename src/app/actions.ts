"use server";
import { z } from "zod";
import { authClient } from "@/lib/server/auth";
export async function signIn(
  mode: "login" | "register",
  email: string,
  password: string,
) {
  if (
    !z.string().email().max(254).safeParse(email).success ||
    password.length < 8 ||
    password.length > 256
  )
    return {
      error: "Enter a valid email and a password with 8–256 characters.",
    };
  const client = await authClient();
  const result =
    mode === "register"
      ? await client.auth.signUp({ email, password })
      : await client.auth.signInWithPassword({ email, password });
  if (result.error) return { error: result.error.message };
  return { confirm: !result.data.session };
}
export async function signOut() {
  const { error } = await (await authClient()).auth.signOut();
  if (error) throw new Error("Sign out failed. Try again.");
}

export async function requestPasswordReset(email: string) {
  if (!z.email().max(254).safeParse(email).success)
    return { error: "Enter a valid email address." };
  const { error } = await (
    await authClient()
  ).auth.resetPasswordForEmail(email);
  return error
    ? { error: "Unable to request a reset. Try again shortly." }
    : {};
}
export async function updatePassword(password: string) {
  if (password.length < 8 || password.length > 256)
    return { error: "Use 8–256 characters." };
  const client = await authClient();
  const { data } = await client.auth.getUser();
  if (!data.user)
    return {
      error: "Request a fresh password reset link and open it in this browser.",
    };
  const { error } = await client.auth.updateUser({ password });
  return error
    ? {
        error:
          "Password update failed. Try a different password or request a fresh link.",
      }
    : {};
}
