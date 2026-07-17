CREATE TABLE IF NOT EXISTS "operation_rate_counters" (
  "key" varchar(128) PRIMARY KEY NOT NULL,
  "operation" varchar(64) NOT NULL,
  "scope" varchar(16) NOT NULL,
  "subject_hash" varchar(64) NOT NULL,
  "window_started_at" timestamp with time zone NOT NULL,
  "request_count" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operation_rate_counters_expires_idx" ON "operation_rate_counters" USING btree ("expires_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "operation_budgets" (
  "key" varchar(128) PRIMARY KEY NOT NULL,
  "workspace_id" varchar(128) NOT NULL,
  "period_started_at" timestamp with time zone NOT NULL,
  "limit_units" integer NOT NULL,
  "reserved_units" integer DEFAULT 0 NOT NULL,
  "used_units" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "operation_budgets_workspace_period_idx" UNIQUE("workspace_id", "period_started_at")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "operation_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "idempotency_key" varchar(128) NOT NULL UNIQUE,
  "operation" varchar(64) NOT NULL,
  "actor_id" varchar(128) NOT NULL,
  "workspace_id" varchar(128) NOT NULL,
  "buyer_id" uuid,
  "status" varchar(16) NOT NULL,
  "budget_period_started_at" timestamp with time zone,
  "reserved_units" integer DEFAULT 0 NOT NULL,
  "actual_units" integer DEFAULT 0 NOT NULL,
  "result" jsonb,
  "error_code" varchar(64),
  "lease_expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operation_runs_buyer_operation_idx" ON "operation_runs" USING btree ("buyer_id", "operation");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operation_runs_lease_idx" ON "operation_runs" USING btree ("status", "lease_expires_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operation_runs_workspace_idx" ON "operation_runs" USING btree ("workspace_id", "created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "operation_runs_active_buyer_lease_idx"
  ON "operation_runs" ("buyer_id", "operation")
  WHERE "buyer_id" IS NOT NULL AND "status" = 'running';
