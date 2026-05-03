import { pgTable, serial, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const gearListingsTable = pgTable("gear_listings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  condition: text("condition").notNull(),
  listingType: text("listing_type").notNull(),
  price: numeric("price", { precision: 8, scale: 2 }),
  tradeFor: text("trade_for"),
  location: text("location").notNull(),
  contact: text("contact").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type GearListing = typeof gearListingsTable.$inferSelect;
