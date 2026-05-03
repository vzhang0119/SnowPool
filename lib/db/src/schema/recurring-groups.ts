import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";

export const recurringGroupsTable = pgTable("recurring_groups", {
  id: serial("id").primaryKey(),
  driverName: text("driver_name").notNull(),
  driverContact: text("driver_contact").notNull(),
  vehicleDescription: text("vehicle_description").notNull(),
  totalSeats: integer("total_seats").notNull(),
  departureTime: text("departure_time").notNull(),
  pickupIntersection: text("pickup_intersection").notNull(),
  destination: text("destination").notNull(),
  pricePerPerson: numeric("price_per_person", { precision: 10, scale: 2 }).notNull(),
  notes: text("notes"),
  recurringDays: integer("recurring_days").array().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type RecurringGroup = typeof recurringGroupsTable.$inferSelect;
