import { test } from "node:test";
import assert from "node:assert/strict";
import { copyAiMemoryVersion } from "../src/lib/ai-memory";
test("copying an earlier AI memory creates an unapproved independent draft", () => {
  const version = { id: crypto.randomUUID(), changed_at: "2026-12-04T00:00:00Z", title: "Preference", content: "Tea", category: "Personal", provenance: "User", confidence: "verified" as const, importance: 3, include_in_ai: true };
  const draft = copyAiMemoryVersion(version); assert.equal(draft.include_in_ai, false); assert.equal(draft.content, "Tea"); assert.equal(Object.hasOwn(draft, "id"), false); assert.equal(Object.hasOwn(draft, "changed_at"), false); assert.equal(version.include_in_ai, true); assert.throws(() => copyAiMemoryVersion({ ...version, content: "" }));
});
