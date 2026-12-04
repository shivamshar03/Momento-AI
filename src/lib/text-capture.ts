import { fileLimit, inputSchema, type Memory } from "./memory";

export function supportsTextCapture(filename: string | null) { return !!filename && /\.(txt|md)$/i.test(filename); }
export function textFileDraft(item: Pick<Memory, "kind" | "title" | "collection" | "filename">, bytes: Uint8Array) {
  if (item.kind !== "File" || !supportsTextCapture(item.filename)) throw new Error("Choose a .txt or .md File memory.");
  if (bytes.byteLength > fileLimit) throw new Error("File exceeds the 4 MB limit.");
  let content: string; try { content = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { throw new Error("The file must contain valid UTF-8 text."); }
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(content)) throw new Error("The file contains unsupported control characters.");
  if (!content.trim()) throw new Error("The file is empty.");
  if (content.trim().length > 24000) throw new Error("The text is longer than the 24,000-character note limit.");
  return inputSchema.parse({ title: `Extracted: ${item.title}`.slice(0, 150), kind: "Note", collection: item.collection, content, url: "", due: null, done: false, pinned: false });
}
/** Read a response with an explicit byte bound even when Content-Length is missing. */
export async function readTextFileResponse(response: Response) {
  if (!response.ok) throw new Error("File download failed.");
  const declared = response.headers.get("Content-Length"); if (declared && Number(declared) > fileLimit) throw new Error("File exceeds the 4 MB limit.");
  if (!response.body) throw new Error("File data is unavailable.");
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let total = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; total += value.byteLength; if (total > fileLimit) { await reader.cancel(); throw new Error("File exceeds the 4 MB limit."); } chunks.push(value); } } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; } return bytes;
}
