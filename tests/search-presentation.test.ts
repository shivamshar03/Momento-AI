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
test("search commands reflect workspace permissions and match labels", async () => {
  const { searchCommands } = await import("../src/lib/search-presentation");
  const readonly = searchCommands("", { writable: false, ai: false });
  assert.ok(readonly.every((command) => command.group === "Navigate"));
  assert.ok(!readonly.some((command) => command.id === "assistant"));
  assert.deepEqual(searchCommands("reminder", { writable: true, ai: true }).map((command) => command.id), ["reminders", "reminder"]);
  assert.equal(searchCommands("assistant", { writable: true, ai: false }).length, 0);
});
test("recent searches are bounded, deduplicated and ignore blank queries", async () => {
  const { rememberSearch } = await import("../src/lib/search-presentation");
  assert.deepEqual(rememberSearch(["one", "Two"], "  TWO  "), ["TWO", "one"]);
  assert.deepEqual(rememberSearch(["one"], "   "), ["one"]);
  assert.equal(rememberSearch(["1", "2", "3", "4", "5"], "6").length, 5);
});

test("recent search history is isolated between authenticated owners and device mode", async () => {
  const { rememberForScope, recentForScope } = await import("../src/lib/search-presentation");
  const first = rememberForScope(null, "account:first", "private query");
  assert.deepEqual(recentForScope(first, "account:second"), []);
  assert.deepEqual(recentForScope(first, "device"), []);
  assert.deepEqual(recentForScope(first, null), []);
  const second = rememberForScope(first, "account:second", "other query");
  assert.deepEqual(second.entries, ["other query"]);
});

test("person search terms respect the existing limit without splitting surrogate pairs", async () => {
  const { boundedSearchTerm } = await import("../src/lib/search-presentation");
  assert.equal(boundedSearchTerm("a".repeat(119) + "😀"), "a".repeat(119));
  assert.equal(boundedSearchTerm("A Person"), "A Person");
});


test("palette commands cover visible workspace destinations without exposing disabled AI", async () => {
  const { searchCommands } = await import("../src/lib/search-presentation");
  const { navigationGroups } = await import("../src/lib/navigation");
  for (const ai of [false, true]) {
    const expected = navigationGroups.flatMap((group) => group.items).filter((view) => ai || (view !== "Ask Memento" && view !== "AI memories"));
    const commands = searchCommands("", { writable: true, ai });
    assert.deepEqual(commands.filter((command) => command.group === "Navigate").map((command) => command.view), expected);
    assert.equal(new Set(commands.map((command) => command.id)).size, commands.length);
    assert.equal(searchCommands("journal", { writable: false, ai }).find((command) => command.view === "Journal")?.group, "Navigate");
  }
});
