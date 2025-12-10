import { relations } from "drizzle-orm";
import { pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { buyers } from "./buyers";
import { threadTypeEnum } from "./enums";
import { messages } from "./messages";

export const threads = pgTable("threads", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerId: uuid("buyer_id")
    .references(() => buyers.id, { onDelete: "cascade" })
    .notNull(),
  title: varchar("title").notNull(),
  type: threadTypeEnum("type").notNull().default("chat"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const threadsRelations = relations(threads, ({ one, many }) => ({
  buyer: one(buyers, {
    fields: [threads.buyerId],
    references: [buyers.id],
  }),
  messages: many(messages),
}));
