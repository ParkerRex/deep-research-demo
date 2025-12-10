import { relations } from "drizzle-orm";
import { pgTable, text, uuid, varchar } from "drizzle-orm/pg-core";
import { buyers } from "./buyers";

export const buyerProperties = pgTable("buyer_properties", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerId: uuid("buyer_id")
    .references(() => buyers.id, { onDelete: "cascade" })
    .notNull(),
  address: text("address").notNull(),
  estimatedValue: varchar("estimated_value"),
  type: varchar("type"),
});

export const buyerPropertiesRelations = relations(
  buyerProperties,
  ({ one }) => ({
    buyer: one(buyers, {
      fields: [buyerProperties.buyerId],
      references: [buyers.id],
    }),
  }),
);
