import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { markdownBlocks, markdownInline } from "../src/lib/markdown";
test("basic Markdown parsing supports headings, lists, fenced code and inline formatting", () => {
  const blocks = markdownBlocks("# Title\n\n- One\n- Two\n\n```\n<script>unsafe</script>\n```\n\nPlain");
  assert.deepEqual(blocks.map((block) => block.type), ["heading", "list", "code", "paragraph"]);
  assert.deepEqual(markdownInline("A **bold** *word* `code`"), [{ type: "text", text: "A " }, { type: "strong", text: "bold" }, { type: "text", text: " " }, { type: "emphasis", text: "word" }, { type: "text", text: " " }, { type: "code", text: "code" }]);
  assert.deepEqual(markdownInline("[link](https://example.test)"), [{ type: "text", text: "[link](https://example.test)" }]);
  assert.deepEqual(markdownBlocks("```\nunfinished"), [{ type: "code", text: "unfinished" }]);
});
test("Markdown preview escapes raw HTML and does not create links from untrusted input", () => {
  const script = `const R=require('react'),S=require('react-dom/server'),C=require('./src/components/basic-markdown.tsx');process.stdout.write(S.renderToStaticMarkup(R.createElement(C.BasicMarkdown,{text:'# Safe\\n\\n<img src=x onerror=alert(1)>\\n[jump](javascript:alert(1))'})))`;
  const result = spawnSync(process.execPath, ["--import", "tsx", "-e", script], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr); assert.match(result.stdout, /&lt;img/); assert.doesNotMatch(result.stdout, /<img|href=/i); assert.match(result.stdout, /<h4>/);
});
test("assistant formatting preserves code and treats executable markup as text", () => {
  const blocks = markdownBlocks("## Summary\n\n- **Safe** item\n\n```js\n<script>alert(1)</script>\n```\n\n[bad](javascript:alert(1))");
  assert.deepEqual(blocks.map((item) => item.type), ["heading", "list", "code", "paragraph"]);
  assert.deepEqual(blocks[2], { type: "code", text: "<script>alert(1)</script>" });
  assert.deepEqual(markdownInline("[bad](javascript:alert(1))"), [{ type: "text", text: "[bad](javascript:alert(1))" }]);
});
