import { relations } from "drizzle-orm";
import { integer, pgTable, text, uuid, varchar } from "drizzle-orm/pg-core";
import { buyers } from "./buyers";

export const familyMembers = pgTable("family_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerId: uuid("buyer_id")
    .references(() => buyers.id, { onDelete: "cascade" })
    .notNull(),
  relation: varchar("relation").notNull(), // 'spouse' | 'child'
  name: varchar("name"),
  age: integer("age"),
  notes: text("notes"),
});

export const familyMembersRelations = relations(familyMembers, ({ one }) => ({
  buyer: one(buyers, {
    fields: [familyMembers.buyerId],
    references: [buyers.id],
  }),
}));
