import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  vector,
} from "drizzle-orm/pg-core";
import type { Collection, Kind } from "../memory";
export const memories = pgTable("memories", {
  id: uuid().primaryKey().defaultRandom(),
  owner: uuid().notNull(),
  title: text().notNull(),
  content: text().notNull(),
  kind: text().$type<Kind>().notNull(),
  collection: text().$type<Collection>().notNull(),
  url: text().notNull(),
  due: timestamp({ withTimezone: true, mode: "string" }),
  done: boolean().notNull(),
  pinned: boolean().notNull(),
  filename: text(),
  objectKey: text("object_key"),
  created: timestamp({ withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updated: timestamp({ withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  embedding: vector({ dimensions: 1536 }),
  delivered: timestamp({ withTimezone: true, mode: "string" }),
});
