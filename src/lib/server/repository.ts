import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import {
  and,
  eq,
  desc,
  sql,
  cosineDistance,
  isNotNull,
  asc,
} from "drizzle-orm";
import { memories as m } from "./schema";
import { HttpError } from "./auth";
import type { Input } from "../memory";

let connection: ReturnType<typeof drizzle> | undefined;
function database() {
  if (!process.env.DATABASE_URL)
    throw new HttpError(503, "Configure the database connection.");
  return (connection ??= drizzle(
    postgres(process.env.DATABASE_URL, { prepare: false, max: 2 }),
  ));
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
export const inbox = (owner: string) =>
  scoped(owner, (tx) =>
    tx
      .select(fields)
      .from(m)
      .where(and(eq(m.owner, owner), eq(m.done, false), isNotNull(m.delivered)))
      .orderBy(desc(m.delivered)),
  );
export const closest = (owner: string, vector: number[]) =>
  scoped(owner, (tx) =>
    tx
      .select(fields)
      .from(m)
      .where(
        and(
          eq(m.owner, owner),
          isNotNull(m.embedding),
          sql`${cosineDistance(m.embedding, vector)} < 0.7`,
        ),
      )
      .orderBy(asc(cosineDistance(m.embedding, vector)))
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
) {
  return scoped(owner, async (tx) => {
    if (id) {
      const [row] = await tx
        .update(m)
        .set({ ...input, updated: new Date().toISOString() })
        .where(and(eq(m.id, id), eq(m.owner, owner), eq(m.kind, input.kind)))
        .returning(fields);
      if (!row)
        throw new HttpError(404, "Memory not found or its type changed.");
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
