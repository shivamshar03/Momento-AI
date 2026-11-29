import { authClient, isManaged } from "@/lib/server/auth";
import { handle, HttpError, inStage } from "@/lib/server/http";
function redirectWithinSite(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url);
    const token = url.searchParams.get("token_hash");
    const code = url.searchParams.get("code");
    if (!isManaged()) return redirectWithinSite("/");
    const requestedType = url.searchParams.get("type");
    const type =
      requestedType === "recovery" || requestedType === "invite"
        ? requestedType
        : "email";
    const setPassword = type === "recovery" || type === "invite";
    if (token || code) {
      return inStage("auth.callback", async () => {
        const { auth } = await authClient();
        const { error } = token
          ? await auth.verifyOtp({
              token_hash: token,
              type,
            })
          : await auth.exchangeCodeForSession(code!);
        if (
          error &&
          (error.status === 0 || (error.status && error.status >= 500))
        )
          throw new HttpError(
            503,
            "Authentication is temporarily unavailable. Please retry.",
            "auth_service",
          );
        if (!error)
          return redirectWithinSite(setPassword ? "/account/password" : "/");
        return redirectWithinSite("/?auth=expired");
      });
    }
    return redirectWithinSite("/?auth=expired");
  }, req);
}
