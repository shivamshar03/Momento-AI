import { test } from "node:test";
import assert from "node:assert/strict";
import { fileLimit } from "../src/lib/memory";
import { supportsTextCapture, textFileDraft, readTextFileResponse } from "../src/lib/text-capture";
test("plain-text capture creates a validated unsaved note and rejects unsupported content", () => {
  const item = { kind: "File" as const, title: "Notes", collection: "Personal" as const, filename: "notes.TXT" }, encoder = new TextEncoder();
  assert.equal(supportsTextCapture("notes.md"), true); assert.equal(supportsTextCapture("scan.pdf"), false);
  const draft = textFileDraft(item, encoder.encode("  Hello 🌍\nworld  ")); assert.equal(draft.kind, "Note"); assert.equal(draft.content, "Hello 🌍\nworld"); assert.equal(draft.done, false); assert.equal(draft.collection, "Personal");
  assert.throws(() => textFileDraft({ ...item, filename: "file.pdf" }, encoder.encode("text"))); assert.throws(() => textFileDraft(item, new Uint8Array([0xff]))); assert.throws(() => textFileDraft(item, new Uint8Array([0]))); assert.throws(() => textFileDraft(item, encoder.encode(" "))); assert.throws(() => textFileDraft(item, encoder.encode("x".repeat(24001)))); assert.throws(() => textFileDraft(item, new Uint8Array(fileLimit + 1)));
});
test("download reader enforces size while streaming even without a content length", async () => {
  const bytes = await readTextFileResponse(new Response("hello")); assert.equal(new TextDecoder().decode(bytes), "hello");
  await assert.rejects(readTextFileResponse(new Response("no", { status: 404 })));
  await assert.rejects(readTextFileResponse(new Response("x", { headers: { "Content-Length": String(fileLimit + 1) } })));
  let cancelled = false; const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(fileLimit)); controller.enqueue(new Uint8Array(1)); }, cancel() { cancelled = true; } });
  await assert.rejects(readTextFileResponse(new Response(stream))); assert.equal(cancelled, true);
});
