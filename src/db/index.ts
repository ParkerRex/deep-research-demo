import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  // Common Vercel/Neon env var names
  process.env.POSTGRES_URL ??
  process.env.POSTGRES_PRISMA_URL ??
  process.env.POSTGRES_URL_NON_POOLING ??
  // Fallbacks used by tooling in some setups
  process.env.DATABASE_URL_UNPOOLED;

if (!connectionString) {
  throw new Error(
    "Missing Postgres connection string. Set DATABASE_URL (preferred) or POSTGRES_URL / POSTGRES_PRISMA_URL.",
  );
}

export const sql = neon(connectionString);
export const db = drizzle({ client: sql, schema });
