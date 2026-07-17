DO $$
BEGIN
  CREATE TYPE "public"."user_role" AS ENUM ('agent', 'admin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workspaces" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(80) NOT NULL,
  "name" varchar(160) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "workspaces_slug_unique" ON "workspaces" USING btree ("slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "email" varchar(320) NOT NULL,
  "password_hash" text NOT NULL,
  "role" "user_role" DEFAULT 'agent' NOT NULL,
  "disabled_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_workspace_id_workspaces_id_fk"
    FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_workspace_email_unique" ON "users" USING btree ("workspace_id", "email");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "token_hash" varchar(64) NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sessions_token_hash_unique" ON "sessions" USING btree ("token_hash");
--> statement-breakpoint
ALTER TABLE "buyers" ADD COLUMN IF NOT EXISTS "workspace_id" uuid;
--> statement-breakpoint
ALTER TABLE "buyers" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "buyers" ADD CONSTRAINT "buyers_workspace_id_workspaces_id_fk"
    FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "buyers" ADD CONSTRAINT "buyers_owner_user_id_users_id_fk"
    FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "buyers_workspace_email_unique" ON "buyers" USING btree ("workspace_id", "email");
--> statement-breakpoint
ALTER TABLE "buyers" DROP CONSTRAINT IF EXISTS "buyers_email_unique";
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "buyers_workspace_owner_idx" ON "buyers" USING btree ("workspace_id", "owner_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auth_login_rate_counters" (
  "subject_hash" varchar(64) PRIMARY KEY NOT NULL,
  "window_started_at" timestamp with time zone NOT NULL,
  "request_count" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auth_login_rate_counters_expires_idx" ON "auth_login_rate_counters" USING btree ("expires_at");
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "buyers" ADD CONSTRAINT "buyers_workspace_id_required"
    CHECK ("workspace_id" IS NOT NULL) NOT VALID;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  ALTER TABLE "buyers" ADD CONSTRAINT "buyers_owner_user_id_required"
    CHECK ("owner_user_id" IS NOT NULL) NOT VALID;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "buyers"
    WHERE "workspace_id" IS NULL OR "owner_user_id" IS NULL
  ) THEN
    ALTER TABLE "buyers" ALTER COLUMN "workspace_id" SET NOT NULL;
    ALTER TABLE "buyers" ALTER COLUMN "owner_user_id" SET NOT NULL;
    ALTER TABLE "buyers" DROP CONSTRAINT "buyers_workspace_id_required";
    ALTER TABLE "buyers" DROP CONSTRAINT "buyers_owner_user_id_required";
  END IF;
END $$;
