import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { buyers } from "./buyers";
import { sentimentEnum } from "./enums";

export const socialPosts = pgTable("social_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerId: uuid("buyer_id")
    .references(() => buyers.id, { onDelete: "cascade" })
    .notNull(),
  platform: varchar("platform").notNull(),
  content: text("content").notNull(),
  date: timestamp("date").notNull(),
  sentiment: sentimentEnum("sentiment"),
});

export const socialPostsRelations = relations(socialPosts, ({ one }) => ({
  buyer: one(buyers, {
    fields: [socialPosts.buyerId],
    references: [buyers.id],
  }),
}));
