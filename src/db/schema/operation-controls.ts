import {
  index,
  integer,
  jsonb,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const operationRateCounters = pgTable(
  "operation_rate_counters",
  {
    key: varchar("key", { length: 128 }).primaryKey(),
    operation: varchar("operation", { length: 64 }).notNull(),
    scope: varchar("scope", { length: 16 }).notNull(),
    subjectHash: varchar("subject_hash", { length: 64 }).notNull(),
    windowStartedAt: timestamp("window_started_at", {
      withTimezone: true,
    }).notNull(),
    requestCount: integer("request_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("operation_rate_counters_expires_idx").on(table.expiresAt)],
);

export const operationBudgets = pgTable(
  "operation_budgets",
  {
    key: varchar("key", { length: 128 }).primaryKey(),
    workspaceId: varchar("workspace_id", { length: 128 }).notNull(),
    periodStartedAt: timestamp("period_started_at", {
      withTimezone: true,
    }).notNull(),
    limitUnits: integer("limit_units").notNull(),
    reservedUnits: integer("reserved_units").notNull().default(0),
    usedUnits: integer("used_units").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("operation_budgets_workspace_period_idx").on(
      table.workspaceId,
      table.periodStartedAt,
    ),
  ],
);

export const operationRuns = pgTable(
  "operation_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    idempotencyKey: varchar("idempotency_key", { length: 128 })
      .notNull()
      .unique(),
    operation: varchar("operation", { length: 64 }).notNull(),
    actorId: varchar("actor_id", { length: 128 }).notNull(),
    workspaceId: varchar("workspace_id", { length: 128 }).notNull(),
    buyerId: uuid("buyer_id"),
    status: varchar("status", { length: 16 }).notNull(),
    budgetPeriodStartedAt: timestamp("budget_period_started_at", {
      withTimezone: true,
    }),
    reservedUnits: integer("reserved_units").notNull().default(0),
    actualUnits: integer("actual_units").notNull().default(0),
    result: jsonb("result").$type<unknown>(),
    errorCode: varchar("error_code", { length: 64 }),
    leaseExpiresAt: timestamp("lease_expires_at", {
      withTimezone: true,
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("operation_runs_buyer_operation_idx").on(
      table.buyerId,
      table.operation,
    ),
    index("operation_runs_lease_idx").on(table.status, table.leaseExpiresAt),
    index("operation_runs_workspace_idx").on(
      table.workspaceId,
      table.createdAt,
    ),
  ],
);
