import { test } from "node:test";
import assert from "node:assert/strict";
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
