import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { aiMemoryInput, aiMemoryRequest } from "@/lib/ai-memory";
type Context = { params: Promise<{ id: string }> };
const input = z.object({ expected:aiMemoryInput.strict(), expected_updated:z.string().datetime({ offset:true }), value:aiMemoryRequest }).strict();
export function POST(req: Request, ctx: Context) { return handle(async () => {
 protectMutation(req); const { client,access } = await identity(req,"ai"); if (!access.writable) throw new HttpError(403,"This workspace is read-only."); const id = z.string().uuid().parse((await ctx.params).id), request = input.parse(await req.json()), { sensitive_acknowledged: _acknowledged, ...value } = request.value; void _acknowledged;
 const { data,error } = await client.rpc("memento_restore_ai_memory",{ p_id:id,p_expected:request.expected,p_expected_updated:request.expected_updated,p_value:value }); if (error) throw new HttpError(503,"Memory restoration is unavailable. Check database setup."); if (!data.length) throw new HttpError(409,"This memory changed or is unavailable. Refresh before restoring."); return data[0];
},req); }
