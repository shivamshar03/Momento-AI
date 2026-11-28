import { authClient, isManaged } from "@/lib/server/auth";
function redirectWithinSite(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token_hash");
  const code = url.searchParams.get("code");
  if (!isManaged()) return redirectWithinSite("/");
  const recovery = url.searchParams.get("type") === "recovery";
  if (token || code) {
    const { auth } = await authClient();
    const { error } = token
      ? await auth.verifyOtp({
          token_hash: token,
          type: recovery ? "recovery" : "email",
        })
      : await auth.exchangeCodeForSession(code!);
    if (!error) return redirectWithinSite(recovery ? "/account/password" : "/");
  }
  return redirectWithinSite("/?auth=expired");
}
