import "server-only";
import postgres from "postgres";
let pool: ReturnType<typeof postgres> | undefined;
export function db() {
  if (!process.env.DATABASE_URL)
    throw new Error("Database connection required");
  return (pool ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 2,
  }));
}
