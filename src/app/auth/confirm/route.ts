import { authClient, isManaged } from "@/lib/server/auth";
import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const url = new URL(req.url),
    token = url.searchParams.get("token_hash");
  if (!isManaged()) return NextResponse.redirect(new URL("/", url));
  const recovery = url.searchParams.get("type") === "recovery";
  if (token) {
    const { error } = await (
      await authClient()
    ).auth.verifyOtp({
      token_hash: token,
      type: recovery ? "recovery" : "email",
    });
    if (!error)
      return NextResponse.redirect(
        new URL(recovery ? "/account/password" : "/", url),
      );
  }
  return NextResponse.redirect(new URL("/?auth=expired", url));
}
