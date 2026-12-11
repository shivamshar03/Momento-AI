import { test } from "node:test";
import assert from "node:assert/strict";
import { searchResultIndex, searchTitleSegments } from "../src/lib/search-presentation";

test("search highlighting is literal, bounded and preserves original text", () => {
  assert.deepEqual(searchTitleSegments("A [note] and [NOTE]", "[note]"), [
    { text: "A ", match: false }, { text: "[note]", match: true }, { text: " and ", match: false }, { text: "[NOTE]", match: true },
  ]);
  assert.deepEqual(searchTitleSegments("hello", ".*"), [{ text: "hello", match: false }]);
  assert.equal(searchTitleSegments("İstanbul", "i").map((x) => x.text).join(""), "İstanbul");
  assert.deepEqual(searchTitleSegments("hello", "  "), [{ text: "hello", match: false }]);
});
test("search keyboard navigation respects list bounds", () => {
  assert.equal(searchResultIndex(-1, "ArrowDown", 3), 0);
  assert.equal(searchResultIndex(0, "ArrowUp", 3), 0);
  assert.equal(searchResultIndex(2, "ArrowDown", 3), 2);
  assert.equal(searchResultIndex(1, "Home", 3), 0);
  assert.equal(searchResultIndex(1, "End", 3), 2);
  assert.equal(searchResultIndex(-1, "Home", 3), -1);
  assert.equal(searchResultIndex(0, "ArrowDown", 0), -1);
});
