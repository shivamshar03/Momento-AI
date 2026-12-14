import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("managed search discloses semantic provider use with an unchecked choice", () => {
  const script = `const R=require('react'),S=require('react-dom/server'),D=require('./src/components/semantic-search-choice.tsx'); process.stdout.write(S.renderToStaticMarkup(R.createElement(D.SemanticSearchChoice,{onChange:()=>{}})))`;
  const result = spawnSync(process.execPath, ["--import", "tsx", "-e", script], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /sends search text to the configured embedding service/);
  const checkbox = result.stdout.match(/<input[^>]*type="checkbox"[^>]*>/)?.[0];
  assert.ok(checkbox); assert.doesNotMatch(checkbox, /\schecked(?:=|\s|>)/);
});
