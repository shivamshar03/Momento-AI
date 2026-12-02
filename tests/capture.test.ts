import { test } from "node:test";
import assert from "node:assert/strict";
import { captureBatch, capturePreviewRequest } from "../src/lib/capture-batch";
import { prepareCapture } from "../src/lib/capture";
import { inputSchema } from "../src/lib/memory";

test("quick capture prepares reviewable local note and URL drafts", () => {
  const note = prepareCapture("  Passport\nIn the desk drawer  ", "Personal");
  assert.equal(note.title, "Passport");
  assert.equal(note.content, "Passport\nIn the desk drawer");
  assert.equal(inputSchema.parse(note).kind, "Note");
  const link = prepareCapture("https://example.com/guide", "Work");
  assert.equal(inputSchema.parse(link).kind, "Link");
  assert.equal(link.url, "https://example.com/guide");
  assert.equal(prepareCapture("javascript:alert(1)", "Ideas").kind, "Note");
  assert.throws(() => prepareCapture("  ", "Work"));
  assert.throws(() => prepareCapture("x".repeat(24001), "Work"));
});


test("AI capture validates time zone, bounded batches and supported record types", () => {
  const note = prepareCapture("Remember my map", "Personal");
  assert.equal(captureBatch.safeParse([note]).success, true);
  assert.equal(captureBatch.safeParse([]).success, false);
  assert.equal(captureBatch.safeParse(Array(11).fill(note)).success, false);
  assert.equal(captureBatch.safeParse([{ ...note, kind: "File" }]).success, false);
  assert.equal(captureBatch.safeParse([{ ...note, kind: "Reminder", due: null }]).success, false);
  assert.equal(capturePreviewRequest.safeParse({ text: "hello", timezone: "Asia/Kolkata" }).success, true);
  assert.equal(capturePreviewRequest.safeParse({ text: "hello", timezone: "Invalid/Place" }).success, false);
});
