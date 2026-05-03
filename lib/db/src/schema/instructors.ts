import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";

export const instructorsTable = pgTable("instructors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  contact: text("contact").notNull(),
  bio: text("bio").notNull(),
  specialties: text("specialties").array().notNull().default([]),
  skillLevels: text("skill_levels").array().notNull().default([]),
  resorts: text("resorts").array().notNull().default([]),
  languages: text("languages").array().notNull().default([]),
  pricePerHour: numeric("price_per_hour", { precision: 8, scale: 2 }).notNull(),
  yearsExperience: integer("years_experience").notNull(),
  certifications: text("certifications"),
  carpoolBundleDiscount: integer("carpool_bundle_discount"),
  riderBundleDiscount: integer("rider_bundle_discount"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Instructor = typeof instructorsTable.$inferSelect;
