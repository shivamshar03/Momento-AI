import type { Collection, Input } from "./memory";

/** Prepare one editable draft locally; no text is sent to a model or saved. */
export function prepareCapture(raw: string, collection: Collection): Input {
  const text = raw.trim();
  if (!text) throw new Error("Enter something to capture.");
  if (text.length > 24000) throw new Error("Capture must be at most 24,000 characters.");
  let url = "";
  try {
    const parsed = new URL(text);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && text.length <= 2048) url = parsed.href;
  } catch { /* Non-URL input becomes a note. */ }
  const firstLine = text.split(/\r?\n/)[0].trim();
  return { title: firstLine.slice(0, 150), kind: url ? "Link" : "Note", collection, content: url ? "" : text, url, due: null, done: false, pinned: false };
}
