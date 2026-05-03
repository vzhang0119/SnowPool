import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ridesTable = pgTable("rides", {
  id: serial("id").primaryKey(),
  driverName: text("driver_name").notNull(),
  driverContact: text("driver_contact").notNull(),
  vehicleDescription: text("vehicle_description").notNull(),
  totalSeats: integer("total_seats").notNull(),
  availableSeats: integer("available_seats").notNull(),
  departureDate: text("departure_date").notNull(),
  departureTime: text("departure_time").notNull(),
  pickupIntersection: text("pickup_intersection").notNull(),
  destination: text("destination").notNull(),
  pricePerPerson: numeric("price_per_person", { precision: 10, scale: 2 }).notNull(),
  notes: text("notes"),
  status: text("status", { enum: ["open", "full", "in_progress", "completed", "cancelled"] }).notNull().default("open"),
  recurringGroupId: integer("recurring_group_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRideSchema = createInsertSchema(ridesTable).omit({ id: true, createdAt: true });
export type InsertRide = z.infer<typeof insertRideSchema>;
export type Ride = typeof ridesTable.$inferSelect;
