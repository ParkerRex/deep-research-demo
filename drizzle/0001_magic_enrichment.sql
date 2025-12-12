DO $$
BEGIN
  ALTER TYPE "public"."thread_type" ADD VALUE 'enrichment';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

ALTER TABLE "buyers" ADD COLUMN IF NOT EXISTS "social_info" jsonb;
--> statement-breakpoint
ALTER TABLE "buyers" ADD COLUMN IF NOT EXISTS "enrichment_status" varchar DEFAULT 'idle' NOT NULL;
--> statement-breakpoint
ALTER TABLE "buyers" ADD COLUMN IF NOT EXISTS "enrichment_draft" jsonb;
--> statement-breakpoint
ALTER TABLE "buyers" ADD COLUMN IF NOT EXISTS "enrichment_applied_at" timestamp;
