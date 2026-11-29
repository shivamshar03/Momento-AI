import "server-only";
import postgres from "postgres";
import { HttpError } from "./http";

export const databaseUrl = () =>
  process.env.DATABASE_URL?.trim() ||
  process.env.SUPABASE_POSTGRES_URL?.trim() ||
  process.env.POSTGRES_URL?.trim();

export function createPool() {
  const url = databaseUrl();
  if (!url)
    throw new HttpError(
      503,
      "Workspace database is not configured. Set DATABASE_URL, SUPABASE_POSTGRES_URL, or POSTGRES_URL in the deployment.",
      "configuration",
    );
  return postgres(url, {
    prepare: false,
    max: 2,
    connect_timeout: 10,
    idle_timeout: 20,
  });
}

let pool: ReturnType<typeof postgres> | undefined;
export const db = () => (pool ??= createPool());
