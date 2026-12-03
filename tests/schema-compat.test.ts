import { test } from "node:test";
import assert from "node:assert/strict";
import { missingConversationSearch, missingAiSourceColumn, missingAiMemorySearch, missingPeopleProfileColumns, missingPeopleAiConsentColumn, missingPeopleSourceColumn, missingGoalClassification, missingHabitSchedule, legacyPage } from "../src/lib/schema-compat";

test("migration compatibility only handles the specific missing objects", () => {
  assert.equal(missingConversationSearch({ code: "PGRST202", message: "Could not find public.memento_search_conversations in schema cache" }), true);
  assert.equal(missingConversationSearch({ code: "42883", message: "function public.memento_search_conversations does not exist" }), true);
  assert.equal(missingConversationSearch({ code: "42501", message: "permission denied for memento_search_conversations" }), false);
  assert.equal(missingConversationSearch({ code: "PGRST202", message: "another function is missing" }), false);
  assert.equal(missingAiSourceColumn({ code: "PGRST204", message: "Could not find the 'ai_source_ids' column" }), true);
  assert.equal(missingAiSourceColumn({ code: "42703", message: "column ai_source_ids does not exist" }), true);
  assert.equal(missingAiSourceColumn({ code: "42703", message: "column answer does not exist" }), false);
  assert.equal(missingAiSourceColumn({ code: "42501", message: "permission denied for ai_source_ids" }), false);
  assert.equal(missingAiMemorySearch({ code: "PGRST202", message: "function memento_search_ai_memories not found" }), true);
  assert.equal(missingAiMemorySearch({ code: "42501", message: "permission denied for memento_search_ai_memories" }), false);
  assert.equal(missingPeopleProfileColumns({ code: "42703", message: "column people.occupation does not exist" }), true);
  assert.equal(missingPeopleProfileColumns({ code: "PGRST204", message: "missing anniversary column" }), true);
  assert.equal(missingPeopleProfileColumns({ code: "42501", message: "permission denied for occupation" }), false);
  assert.equal(missingPeopleProfileColumns({ code: "42703", message: "column birthday missing" }), false);
  assert.equal(missingPeopleAiConsentColumn({ code: "PGRST204", message: "missing allow_ai column" }), true);
  assert.equal(missingPeopleAiConsentColumn({ code: "42501", message: "permission denied for allow_ai" }), false);
  assert.equal(missingPeopleSourceColumn({ code: "PGRST204", message: "missing people_source_ids column" }), true);
  assert.equal(missingPeopleSourceColumn({ code: "42501", message: "permission denied for people_source_ids" }), false);
});
test("legacy fallback reports bounded pages without fabricating more results", () => {
  const rows = Array.from({ length: 25 }, (_, i) => i);
  assert.deepEqual(legacyPage(rows, 0), { items: rows.slice(0, 20), nextPage: 1, limited: true });
  assert.deepEqual(legacyPage(rows, 1), { items: rows.slice(20), nextPage: null, limited: true });
});

test("goal classification fallback recognizes only missing classification columns", () => {
  assert.equal(missingGoalClassification({ code: "PGRST204", message: "Could not find the 'priority' column" }), true);
  assert.equal(missingGoalClassification({ code: "42703", message: "column goals.horizon does not exist" }), true);
  assert.equal(missingGoalClassification({ code: "42501", message: "permission denied for priority" }), false);
  assert.equal(missingGoalClassification({ code: "42703", message: "column goals.title does not exist" }), false);
});

test("habit schedule fallback recognizes only a missing schedule column", () => {
  assert.equal(missingHabitSchedule({ code: "PGRST204", message: "Could not find the 'schedule_mask' column" }), true);
  assert.equal(missingHabitSchedule({ code: "42703", message: "column habits.schedule_mask does not exist" }), true);
  assert.equal(missingHabitSchedule({ code: "42501", message: "permission denied for schedule_mask" }), false);
  assert.equal(missingHabitSchedule({ code: "42703", message: "column habits.title does not exist" }), false);
});
