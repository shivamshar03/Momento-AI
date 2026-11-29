import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { listMemories, saveMemory } from "@/lib/server/repository";
import { inputSchema, fileLimit } from "@/lib/memory";
export function GET(req: Request) {
  return handle(async () => listMemories((await identity(req)).user.id), req);
}
export function POST(req: Request) {
  return handle(async () => {
    protectMutation(req);
    const { user, client } = await identity(req, "writable");
    const form = req.headers
      .get("content-type")
      ?.includes("multipart/form-data")
      ? await req.formData()
      : null;
    const data = inputSchema.parse(
      form ? JSON.parse(String(form.get("data"))) : await req.json(),
    );
    if (data.kind !== "File") return saveMemory(user.id, data);
    const file = form?.get("file");
    if (
      !(file instanceof File) ||
      file.size > fileLimit ||
      file.name.length > 255
    )
      throw new HttpError(400, "Choose a file up to 4 MB with a shorter name.");
    const objectKey = user.id + "/" + crypto.randomUUID();
    const bucket = client.storage.from("memento-private");
    const { error } = await bucket.upload(objectKey, file, {
      contentType: "application/octet-stream",
    });
    if (error) throw new HttpError(502, "File upload failed.");
    try {
      return await saveMemory(user.id, data, undefined, {
        filename: file.name,
        objectKey,
      });
    } catch (e) {
      await bucket.remove([objectKey]);
      throw e;
    }
  }, req);
}
