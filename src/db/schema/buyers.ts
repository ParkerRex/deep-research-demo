import { relations } from "drizzle-orm";
import {
  boolean,
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { buyerProperties } from "./buyer-properties";
import { clientIntentEnum, leadStatusEnum } from "./enums";
import { familyMembers } from "./family-members";
import { socialPosts } from "./social-posts";
import { threads } from "./threads";
import { timelineEvents } from "./timeline-events";

export const buyers = pgTable("buyers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email").unique().notNull(),
  status: leadStatusEnum("status").notNull().default("lead"),
  intent: clientIntentEnum("intent").notNull().default("buy"),
  firstName: varchar("first_name").notNull(),
  lastName: varchar("last_name").notNull(),
  marriageStatus: boolean("marriage_status").default(false),
  spouseName: varchar("spouse_name"),
  placeOfWork: varchar("place_of_work"),
  jobTitle: varchar("job_title"),

  // JSONB columns for flexible data
  assets: jsonb("assets").$type<{
    estimatedNetWorth: string;
    buyingPower: "High" | "Medium" | "Low";
    vehicles?: string[];
  }>(),

  strategy: jsonb("strategy").$type<{
    compliment: string;
    commonGround: string;
    suggestedApproach: string;
  }>(),

  researchProgress: jsonb("research_progress").$type<{
    osint: "pending" | "scanning" | "complete";
    gemini: "pending" | "analyzing" | "complete";
    logs: string[];
  }>(),

  socialInfo: jsonb("social_info").$type<{
    handle?: string;
    recentLocation?: string;
  }>(),

  enrichmentStatus: varchar("enrichment_status").notNull().default("idle"),
  enrichmentDraft: jsonb("enrichment_draft").$type<{
    draftId: string;
    createdAt: string;
    status: "running" | "needs_confirmation" | "applied" | "error";
    proposedChanges: Array<{
      path: string;
      oldValue: string;
      newValue: string;
      confidence: number;
      evidenceCites: number[];
    }>;
    extractedFields: Record<string, unknown>;
    citationMap?: Record<
      string,
      { title?: string; url?: string; snippet?: string }
    >;
    model?: string;
    error?: string;
  }>(),
  enrichmentAppliedAt: timestamp("enrichment_applied_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const buyersRelations = relations(buyers, ({ many }) => ({
  properties: many(buyerProperties),
  familyMembers: many(familyMembers),
  socialPosts: many(socialPosts),
  threads: many(threads),
  timelineEvents: many(timelineEvents),
}));
