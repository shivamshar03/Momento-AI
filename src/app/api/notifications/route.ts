import { identity } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { inbox } from "@/lib/server/repository";
export function GET(req: Request) {
  return handle(async () => inbox((await identity(req)).user.id), req);
}
