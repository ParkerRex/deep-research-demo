import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { buyers } from "./buyers";
import { timelineEventTypeEnum } from "./enums";

export const timelineEvents = pgTable("timeline_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerId: uuid("buyer_id")
    .references(() => buyers.id, { onDelete: "cascade" })
    .notNull(),
  type: timelineEventTypeEnum("type").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const timelineEventsRelations = relations(timelineEvents, ({ one }) => ({
  buyer: one(buyers, {
    fields: [timelineEvents.buyerId],
    references: [buyers.id],
  }),
}));
