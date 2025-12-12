import { config } from "dotenv";

// Prefer Next.js env convention, with local taking precedence.
config({ path: ".env.local" });
config({ path: ".env.development.local" });

import { defineConfig } from "drizzle-kit";

const drizzleDatabaseUrl =
  process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

if (!drizzleDatabaseUrl) {
  throw new Error(
    "DATABASE_URL_UNPOOLED (preferred) or DATABASE_URL is required for drizzle-kit.",
  );
}

export default defineConfig({
  schema: "./src/db/schema",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: drizzleDatabaseUrl,
  },
});
