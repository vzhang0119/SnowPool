import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { instructorsTable } from "./instructors";
import { bookingsTable } from "./bookings";

export const bundleClaimsTable = pgTable("bundle_claims", {
  id: serial("id").primaryKey(),
  instructorId: integer("instructor_id").notNull().references(() => instructorsTable.id, { onDelete: "cascade" }),
  bookingId: integer("booking_id").notNull().references(() => bookingsTable.id, { onDelete: "cascade" }),
  dealType: text("deal_type", { enum: ["carpool_bundle", "rider_bundle"] }).notNull(),
  studentName: text("student_name").notNull(),
  studentContact: text("student_contact").notNull(),
  discountPercent: integer("discount_percent").notNull(),
  discountCode: text("discount_code").notNull().unique(),
  status: text("status", { enum: ["pending", "verified", "used"] }).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type BundleClaim = typeof bundleClaimsTable.$inferSelect;
