import { identity } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
export function GET(req: Request) {
  return handle(async () => {
    const { user } = await identity(req);
    return {
      name:
        user.user_metadata?.name || user.email?.split("@")[0] || "My workspace",
    };
  });
}
