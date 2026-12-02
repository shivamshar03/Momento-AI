import { test } from "node:test";
import assert from "node:assert/strict";
import { aiToolArguments } from "../src/lib/ai-tool-schema";
import { executeReadOnlyTool } from "../src/lib/server/ai-tools";
import { preferencesSchema } from "../src/lib/account";

test("AI read-only tools are opt-in and reject untrusted operations and owner overrides", async () => {
  assert.equal(preferencesSchema.parse({}).aiToolsEnabled, false);
  assert.equal(aiToolArguments.safeParse({ name: "delete_memory", arguments: {} }).success, false);
  assert.equal(aiToolArguments.safeParse({ name: "list_due_reminders", arguments: { owner: "other" } }).success, false);
  assert.equal(aiToolArguments.safeParse({ name: "search_memories", arguments: { query: "test", owner: "other" } }).success, false);
  let seen = "";
  const search = async (owner: string, query: string) => { seen = owner + ":" + query; return []; };
  await executeReadOnlyTool("authenticated-owner", "search_memories", '{"query":"passport"}', search);
  assert.equal(seen, "authenticated-owner:passport");
  await assert.rejects(executeReadOnlyTool("authenticated-owner", "delete_memory", "{}", search));
  await assert.rejects(executeReadOnlyTool("authenticated-owner", "search_memories", '{"query":"passport","owner":"other"}', search));
  await assert.rejects(executeReadOnlyTool("authenticated-owner", "search_memories", "not-json", search));
});
