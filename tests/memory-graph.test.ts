import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionGraph } from "../src/lib/memory-graph";
import type { Memory } from "../src/lib/memory";
test("collection graph displays only real membership with bounded deterministic pages", () => {
  const base: Memory = { id: "a", kind: "Note", title: "Memory", collection: "Personal", content: "", url: "", due: null, done: false, pinned: false, filename: null, created: "", updated: "2026-12-01T00:00:00.000Z" };
  const items = Array.from({ length: 21 }, (_, i) => ({ ...base, id: String(i).padStart(2, "0") })); items.push({ ...base, id: "other", collection: "Work" });
  const first = collectionGraph(items, "Personal", 0), second = collectionGraph(items, "Personal", 1); assert.equal(first.total, 21); assert.equal(first.nodes.length, 20); assert.equal(first.nextPage, 1); assert.equal(second.nodes.length, 1); assert.equal(second.nextPage, null); assert.equal(collectionGraph(items, "Personal", 10).page, 1);
  assert.ok(first.nodes.every((node) => node.item.collection === "Personal" && Number.isFinite(node.x) && Number.isFinite(node.y))); assert.equal(collectionGraph(items, "Work", 0).nodes[0].item.id, "other"); assert.throws(() => collectionGraph(items, "Work", -1));
});
