import { test } from "node:test";
import assert from "node:assert/strict";
import { pagedSearchRequestSchema, searchRequestSchema } from "../src/lib/memory";
import { mergeSearchResults, searchPageWindow } from "../src/lib/search";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";

test("hybrid ranking combines lexical and semantic matches without duplicates", () => {
  const a = { id: "a" }, b = { id: "b" }, c = { id: "c" };
  assert.deepEqual(mergeSearchResults([a, b], [b, c]), [b, a, c]);
  assert.deepEqual(mergeSearchResults([], [c]), [c]);
});

test("search index migration works with existing records and filters owners", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create table public.memories (owner text, title text, content text, collection text, url text, filename text);
      insert into public.memories values ('alice','Passport','Bedroom drawer','Personal','',''), ('bob','Passport','Office','Work','','');`);
    await db.exec(await readFile("database/004_search.sql", "utf8"));
    await db.exec(await readFile("database/004_search.sql", "utf8"));
    const result = await db.query<{title: string}>(`select title from public.memories where owner=$1 and to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, '') || ' ' || coalesce(collection, '') || ' ' || coalesce(url, '') || ' ' || coalesce(filename, '')) @@ websearch_to_tsquery('simple', $2)`, ["alice", "passport OR missing"]);
    assert.deepEqual(result.rows, [{ title: "Passport" }]);
    assert.equal((await db.query("select * from public.memories")).rows.length, 2);
  } finally { await db.close(); }
});


test("search metadata filters reject unsupported kinds and collections", () => {
  assert.equal(searchRequestSchema.safeParse({ question: "passport", kind: "File", collection: "Personal" }).success, true);
  assert.equal(searchRequestSchema.safeParse({ question: "passport", kind: "Private" }).success, false);
  assert.equal(searchRequestSchema.safeParse({ question: "passport", collection: "Unknown" }).success, false);
});


test("search page windows account for semantic matches without repeating text offsets", () => {
  assert.deepEqual(searchPageWindow(0, 5), { offset: 0, limit: 15 });
  assert.deepEqual(searchPageWindow(1, 5), { offset: 15, limit: 20 });
  assert.deepEqual(searchPageWindow(2, 5), { offset: 35, limit: 20 });
  assert.deepEqual(searchPageWindow(1, 0), { offset: 20, limit: 20 });
});

test("paged search never calls semantic provider unless explicitly enabled", async () => {
  const { pagedSearch } = await import("../src/lib/search");
  let semanticCalls = 0;
  const semantic = async () => { semanticCalls++; return [{ id: "semantic" }]; };
  const lexical = async () => [{ id: "text" }];
  assert.deepEqual(await pagedSearch({ page: 0, useSemantic: false, semantic, lexical }), { items: [{ id: "text" }], nextPage: null });
  assert.equal(semanticCalls, 0);
  assert.deepEqual(await pagedSearch({ page: 0, useSemantic: true, semantic, lexical }), { items: [{ id: "semantic" }, { id: "text" }], nextPage: null });
  assert.equal(semanticCalls, 1);
});


test("body search defaults to no semantic provider and rejects unrecognized input", () => {
  assert.equal(pagedSearchRequestSchema.parse({ question: "private query", page: 0 }).semantic, false);
  assert.equal(pagedSearchRequestSchema.parse({ question: "query", page: 0, semantic: true }).semantic, true);
  assert.equal(pagedSearchRequestSchema.safeParse({ question: "query", page: 0, owner: "other" }).success, false);
});
