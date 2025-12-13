import { type NeonQueryFunction, neon } from "@neondatabase/serverless";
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

const missingConnectionStringError = new Error(
  "Missing Postgres connection string. Set DATABASE_URL (preferred) or POSTGRES_URL / POSTGRES_PRISMA_URL.",
);

type DbClient = ReturnType<typeof drizzle<typeof schema>>;

export const sql: NeonQueryFunction<false, false> = connectionString
  ? neon(connectionString)
  : (((..._args: unknown[]) => {
      throw missingConnectionStringError;
    }) as unknown as NeonQueryFunction<false, false>);

export const db: DbClient = connectionString
  ? drizzle({ client: sql, schema })
  : (new Proxy(
      {},
      {
        get() {
          throw missingConnectionStringError;
        },
      },
    ) as unknown as DbClient);
