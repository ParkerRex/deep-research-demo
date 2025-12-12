import { pgEnum } from "drizzle-orm/pg-core";

export const leadStatusEnum = pgEnum("lead_status", [
  "lead",
  "qualified",
  "viewing",
  "offer",
  "buyer",
  "closed",
]);

export const clientIntentEnum = pgEnum("client_intent", [
  "buy",
  "sell",
  "invest",
]);

export const sentimentEnum = pgEnum("sentiment", [
  "positive",
  "neutral",
  "negative",
]);

export const threadTypeEnum = pgEnum("thread_type", [
  "research",
  "chat",
  "cma",
  "enrichment",
]);

export const messageRoleEnum = pgEnum("message_role", [
  "user",
  "model",
  "system",
]);

export const timelineEventTypeEnum = pgEnum("event_type", [
  "inquiry",
  "research",
  "email",
  "call",
  "viewing",
  "note",
  "cma",
]);
