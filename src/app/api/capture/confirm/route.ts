import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { saveMemories } from "@/lib/server/repository";
import { captureBatch } from "@/lib/capture-batch";
export function POST(req: Request) { return handle(async () => {
  protectMutation(req);
  const { user } = await identity(req, "writable");
  const records = captureBatch.parse(await req.json());
  return saveMemories(user.id, records);
}, req); }
