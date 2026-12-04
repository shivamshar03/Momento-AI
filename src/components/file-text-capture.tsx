"use client";
import { useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceFile } from "@/lib/client/device";
import { fileLimit, type Input, type Memory } from "@/lib/memory";
import { supportsTextCapture, textFileDraft, readTextFileResponse } from "@/lib/text-capture";
import { Button } from "./ui/button";
export function FileTextCapture({ item, managed, review }: { item: Memory; managed: boolean; review: (draft: Input) => void }) {
  const [draft, setDraft] = useState<Input | null>(null), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  if (!supportsTextCapture(item.filename)) return null;
  async function extract() { setBusy(true); setStatus(""); setDraft(null); try {
    let bytes: Uint8Array;
    if (managed) { const { url } = await json<{ url: string }>(`/api/memories/${item.id}/file`), response = await fetch(url, { credentials: "omit" }); bytes = await readTextFileResponse(response); }
    else { const file = await deviceFile(item.id); if (!file) throw new Error("File is unavailable."); if (file.size > fileLimit) throw new Error("File exceeds the 4 MB limit."); bytes = new Uint8Array(await file.arrayBuffer()); }
    setDraft(textFileDraft(item, bytes));
  } catch (error) { setStatus(error instanceof Error ? error.message : "Could not read the file."); } finally { setBusy(false); } }
  return <section><h4>Extract plain text</h4><p>Preview UTF-8 .txt or .md content locally, then review it as a separate note. A saved note becomes a normal workspace memory and may be available to normal search and AI features. This does not extract PDFs, images or handwriting.</p><Button variant="outline" disabled={busy} onClick={extract}>{busy ? "Reading file…" : "Preview file text"}</Button>{status && <p role="status">{status}</p>}{draft && <><p>Unsaved preview:</p><p className="body-copy" style={{ whiteSpace: "pre-wrap" }}>{draft.content}</p><Button variant="outline" onClick={() => review(draft)}>Review as new note</Button></>}</section>;
}
