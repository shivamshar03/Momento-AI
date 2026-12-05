import "server-only";
import { db } from "./db";
import { drizzle } from "drizzle-orm/postgres-js";
import {
  and,
  eq,
  desc,
  sql,
  cosineDistance,
  isNotNull,
  asc,
  notInArray,
  lte,
} from "drizzle-orm";
import { memories as m } from "./schema";
import { HttpError } from "./auth";
import type { Input, Kind, Collection } from "../memory";
export type SearchFilter = { kind?: Kind; collection?: Collection };

let connection: ReturnType<typeof drizzle> | undefined;
function database() {
  return (connection ??= drizzle(db()));
}
type Tx = Parameters<
  Parameters<ReturnType<typeof drizzle>["transaction"]>[0]
>[0];
async function scoped<T>(owner: string, work: (tx: Tx) => Promise<T>) {
  return database().transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('request.jwt.claims', ${JSON.stringify({ sub: owner, role: "authenticated" })},true)`,
    );
    await tx.execute(sql`set local role authenticated`);
    await tx.execute(sql`set local search_path = public, extensions`);
    return work(tx);
  });
}
// Return the same ISO-8601 timestamps as the device adapter.
const isoDate = (value: string) => new Date(value).toISOString();
const fields = {
  id: m.id,
  title: m.title,
  kind: m.kind,
  collection: m.collection,
  content: m.content,
  url: m.url,
  due: sql<string | null>`${m.due}`.mapWith(isoDate),
  done: m.done,
  pinned: m.pinned,
  filename: m.filename,
  created: sql<string>`${m.created}`.mapWith(isoDate),
  updated: sql<string>`${m.updated}`.mapWith(isoDate),
};
export const listMemories = (owner: string) =>
  scoped(owner, (tx) =>
    tx
      .select(fields)
      .from(m)
      .where(eq(m.owner, owner))
      .orderBy(desc(m.updated)),
  );
// Bound the lexical candidate set in PostgreSQL; RLS and the explicit owner
// predicate both apply. The expression matches database/004_search.sql.
export const searchLexical = (owner: string, query: string, filter: SearchFilter = {}, page?: { offset: number; limit: number; exclude: string[] }) =>
  scoped(owner, (tx) => {
    const document = sql`to_tsvector('simple', coalesce(${m.title}, '') || ' ' || coalesce(${m.content}, '') || ' ' || coalesce(${m.collection}, '') || ' ' || coalesce(${m.url}, '') || ' ' || coalesce(${m.filename}, ''))`;
    // OR terms preserve useful matches for natural-language questions.
    const words = query.match(/[\p{L}\p{N}]+/gu)?.slice(0, 30) || [];
    const search = words.join(" OR ");
    const terms = sql`websearch_to_tsquery('simple', ${search})`;
    return tx.select(fields).from(m)
      .where(and(eq(m.owner, owner), filter.kind ? eq(m.kind, filter.kind) : undefined, filter.collection ? eq(m.collection, filter.collection) : undefined, page?.exclude.length ? notInArray(m.id, page.exclude) : undefined, sql`${document} @@ ${terms}`))
      .orderBy(desc(sql`ts_rank_cd(${document}, ${terms})`), desc(m.updated), asc(m.id))
      .limit(page?.limit ?? 50).offset(page?.offset ?? 0);
  });
export const inbox = (owner: string) =>
  scoped(owner, (tx) =>
    tx
      .select(fields)
      .from(m)
      .where(and(eq(m.owner, owner), eq(m.done, false), isNotNull(m.delivered)))
      .orderBy(desc(m.delivered)),
  );
export const dueReminders = (owner: string) => scoped(owner, (tx) =>
  tx.select(fields).from(m).where(and(eq(m.owner, owner), eq(m.kind, "Reminder"), eq(m.done, false), lte(m.due, new Date().toISOString()))).orderBy(asc(m.due), asc(m.id)).limit(10),
);
export const closest = (owner: string, vector: number[], filter: SearchFilter = {}) =>
  scoped(owner, (tx) =>
    tx
      .select(fields)
      .from(m)
      .where(
        and(
          eq(m.owner, owner),
          filter.kind ? eq(m.kind, filter.kind) : undefined,
          filter.collection ? eq(m.collection, filter.collection) : undefined,
          isNotNull(m.embedding),
          sql`${cosineDistance(m.embedding, vector)} < 0.7`,
        ),
      )
      .orderBy(asc(cosineDistance(m.embedding, vector)), asc(m.id))
      .limit(5),
  );
export async function getMemory(owner: string, id: string) {
  const [row] = await scoped(owner, (tx) =>
    tx
      .select({ ...fields, objectKey: m.objectKey })
      .from(m)
      .where(and(eq(m.id, id), eq(m.owner, owner))),
  );
  if (!row) throw new HttpError(404, "Memory not found.");
  return row;
}
export async function saveMemory(
  owner: string,
  input: Input,
  id?: string,
  attachment?: { filename: string; objectKey: string },
  expectedUpdated?: string,
) {
  return scoped(owner, async (tx) => {
    if (id) {
      const [row] = await tx
        .update(m)
        .set({ ...input, updated: new Date().toISOString() })
        .where(and(eq(m.id, id), eq(m.owner, owner), eq(m.kind, input.kind), expectedUpdated ? sql`date_trunc('milliseconds', ${m.updated}) = date_trunc('milliseconds', ${expectedUpdated}::timestamptz)` : undefined))
        .returning(fields);
      if (!row)
        throw new HttpError(expectedUpdated ? 409 : 404, expectedUpdated ? "This memory changed or is unavailable. Refresh before reviewing again." : "Memory not found or its type changed.");
      return row;
    }
    const [row] = await tx
      .insert(m)
      .values({ ...input, owner, ...attachment })
      .returning(fields);
    return row;
  });
}
export async function removeMemory(owner: string, id: string) {
  const deleted = await scoped(owner, (tx) =>
    tx
      .delete(m)
      .where(and(eq(m.id, id), eq(m.owner, owner)))
      .returning({ id: m.id }),
  );
  if (!deleted.length) throw new HttpError(404, "Memory not found.");
}

// Match the displayed occurrence so an old notification cannot snooze a newer one.
export async function snoozeReminder(owner: string, id: string, minutes: number, due: string) {
  return scoped(owner, async (tx) => {
    await tx.execute(sql`select set_config('memento.snoozing', '1', true)`);
    const [row] = await tx.update(m)
      .set({ due: new Date(Date.now() + minutes * 60_000).toISOString(), updated: new Date().toISOString() })
      .where(and(eq(m.owner, owner), eq(m.id, id), eq(m.kind, "Reminder"), eq(m.done, false), eq(m.due, due)))
      .returning(fields);
    if (!row) throw new HttpError(409, "This reminder has changed or is no longer active.");
    return row;
  });
}

export async function completeReminder(owner: string, id: string, due: string) {
  return scoped(owner, async (tx) => {
    const [row] = await tx.update(m)
      .set({ done: true, updated: new Date().toISOString() })
      .where(and(eq(m.owner, owner), eq(m.id, id), eq(m.kind, "Reminder"), eq(m.done, false), eq(m.due, due)))
      .returning(fields);
    if (!row) throw new HttpError(409, "This reminder has changed or is no longer active.");
    return row;
  });
}

/** Save an explicitly confirmed capture atomically under the owner's RLS. */
export async function saveMemories(owner: string, inputs: Input[]) {
  return scoped(owner, async (tx) => tx.insert(m).values(inputs.map((input) => ({ ...input, owner }))).returning(fields));
}
