import { sql } from "@/db";

let ensured: Promise<void> | null = null;

export function ensureDbSchema() {
  if (ensured) return ensured;

  ensured = (async () => {
    // These are idempotent guards so the demo keeps working even if migrations
    // haven't been applied to the connected database yet.
    try {
      await sql`
DO $$
BEGIN
  ALTER TYPE "public"."thread_type" ADD VALUE 'enrichment';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
`;
    } catch {
      // ignore (type might not exist in some local setups)
    }

    await sql`ALTER TABLE buyers ADD COLUMN IF NOT EXISTS social_info jsonb;`;
    await sql`ALTER TABLE buyers ADD COLUMN IF NOT EXISTS enrichment_status varchar DEFAULT 'idle' NOT NULL;`;
    await sql`ALTER TABLE buyers ADD COLUMN IF NOT EXISTS enrichment_draft jsonb;`;
    await sql`ALTER TABLE buyers ADD COLUMN IF NOT EXISTS enrichment_applied_at timestamp;`;
  })();

  return ensured;
}
