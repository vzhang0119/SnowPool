import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { ridesTable } from "@workspace/db";
import { eq, and, gte, sql } from "drizzle-orm";
import {
  CreateRideBody,
  UpdateRideBody,
  ListRidesQueryParams,
  GetRideParams,
  UpdateRideParams,
  DeleteRideParams,
  UpdateTripStatusParams,
  UpdateTripStatusBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/rides/summary", async (req, res) => {
  try {
    const [totalRides] = await db.select({ count: sql<number>`count(*)::int` }).from(ridesTable);
    const [openRides] = await db.select({ count: sql<number>`count(*)::int` }).from(ridesTable).where(eq(ridesTable.status, "open"));
    const [seatsAvail] = await db.select({ total: sql<number>`coalesce(sum(available_seats), 0)::int` }).from(ridesTable).where(eq(ridesTable.status, "open"));

    const today = new Date().toISOString().split("T")[0];
    const [upcoming] = await db.select({ count: sql<number>`count(*)::int` }).from(ridesTable)
      .where(and(eq(ridesTable.status, "open"), gte(ridesTable.departureDate, today)));

    const { bookingsTable } = await import("@workspace/db");
    const [totalBookings] = await db.select({ count: sql<number>`count(*)::int` }).from(bookingsTable);

    res.json({
      totalRides: totalRides.count,
      openRides: openRides.count,
      totalBookings: totalBookings.count,
      totalSeatsAvailable: seatsAvail.total,
      upcomingRides: upcoming.count,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get summary");
    res.status(500).json({ error: "Failed to get summary" });
  }
});

router.get("/rides", async (req, res) => {
  try {
    const parsed = ListRidesQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query params" });
      return;
    }
    const { date, intersection, status } = parsed.data;

    let query = db.select().from(ridesTable);
    const conditions = [];
    if (date) conditions.push(eq(ridesTable.departureDate, date));
    if (intersection) conditions.push(eq(ridesTable.pickupIntersection, intersection));
    if (status) conditions.push(eq(ridesTable.status, status as "open" | "full" | "cancelled"));

    const rides = conditions.length > 0
      ? await query.where(and(...conditions))
      : await query;

    res.json(rides.map(formatRide));
  } catch (err) {
    req.log.error({ err }, "Failed to list rides");
    res.status(500).json({ error: "Failed to list rides" });
  }
});

router.post("/rides", async (req, res) => {
  try {
    const parsed = CreateRideBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }
    const data = parsed.data;
    const [ride] = await db.insert(ridesTable).values({
      driverName: data.driverName,
      driverContact: data.driverContact,
      vehicleDescription: data.vehicleDescription,
      totalSeats: data.totalSeats,
      availableSeats: data.totalSeats,
      departureDate: data.departureDate,
      departureTime: data.departureTime,
      pickupIntersection: data.pickupIntersection,
      destination: data.destination,
      pricePerPerson: String(data.pricePerPerson),
      notes: data.notes ?? null,
      status: "open",
    }).returning();
    res.status(201).json(formatRide(ride));
  } catch (err) {
    req.log.error({ err }, "Failed to create ride");
    res.status(500).json({ error: "Failed to create ride" });
  }
});

router.get("/rides/:rideId", async (req, res) => {
  try {
    const parsed = GetRideParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid ride ID" });
      return;
    }
    const { bookingsTable } = await import("@workspace/db");
    const [ride] = await db.select().from(ridesTable).where(eq(ridesTable.id, parsed.data.rideId));
    if (!ride) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }
    const bookings = await db.select().from(bookingsTable).where(eq(bookingsTable.rideId, parsed.data.rideId));
    res.json({ ...formatRide(ride), bookings: bookings.map(formatBooking) });
  } catch (err) {
    req.log.error({ err }, "Failed to get ride");
    res.status(500).json({ error: "Failed to get ride" });
  }
});

router.patch("/rides/:rideId", async (req, res) => {
  try {
    const paramsParsed = UpdateRideParams.safeParse(req.params);
    const bodyParsed = UpdateRideBody.safeParse(req.body);
    if (!paramsParsed.success || !bodyParsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const data = bodyParsed.data;
    const updateData: Record<string, unknown> = {};
    if (data.vehicleDescription !== undefined) updateData.vehicleDescription = data.vehicleDescription;
    if (data.totalSeats !== undefined) updateData.totalSeats = data.totalSeats;
    if (data.departureDate !== undefined) updateData.departureDate = data.departureDate;
    if (data.departureTime !== undefined) updateData.departureTime = data.departureTime;
    if (data.pickupIntersection !== undefined) updateData.pickupIntersection = data.pickupIntersection;
    if (data.pricePerPerson !== undefined) updateData.pricePerPerson = String(data.pricePerPerson);
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.status !== undefined) updateData.status = data.status;

    const [updated] = await db.update(ridesTable).set(updateData).where(eq(ridesTable.id, paramsParsed.data.rideId)).returning();
    if (!updated) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }
    res.json(formatRide(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to update ride");
    res.status(500).json({ error: "Failed to update ride" });
  }
});

router.patch("/rides/:rideId/trip-status", async (req, res) => {
  try {
    const paramsParsed = UpdateTripStatusParams.safeParse(req.params);
    const bodyParsed = UpdateTripStatusBody.safeParse(req.body);
    if (!paramsParsed.success || !bodyParsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const { rideId } = paramsParsed.data;
    const { status } = bodyParsed.data;

    const [ride] = await db.select().from(ridesTable).where(eq(ridesTable.id, rideId));
    if (!ride) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }

    const validTransitions: Record<string, string[]> = {
      open: ["in_progress"],
      full: ["in_progress"],
      in_progress: ["completed"],
    };
    const allowed = validTransitions[ride.status] ?? [];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: `Cannot transition from '${ride.status}' to '${status}'` });
      return;
    }

    const [updated] = await db.update(ridesTable)
      .set({ status })
      .where(eq(ridesTable.id, rideId))
      .returning();

    res.json(formatRide(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to update trip status");
    res.status(500).json({ error: "Failed to update trip status" });
  }
});

router.delete("/rides/:rideId", async (req, res) => {
  try {
    const parsed = DeleteRideParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid ride ID" });
      return;
    }
    await db.delete(ridesTable).where(eq(ridesTable.id, parsed.data.rideId));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete ride" );
    res.status(500).json({ error: "Failed to delete ride" });
  }
});

function formatRide(ride: typeof ridesTable.$inferSelect) {
  return {
    id: ride.id,
    driverName: ride.driverName,
    driverContact: ride.driverContact,
    vehicleDescription: ride.vehicleDescription,
    totalSeats: ride.totalSeats,
    availableSeats: ride.availableSeats,
    departureDate: ride.departureDate,
    departureTime: ride.departureTime,
    pickupIntersection: ride.pickupIntersection,
    destination: ride.destination,
    pricePerPerson: Number(ride.pricePerPerson),
    notes: ride.notes ?? null,
    status: ride.status,
    recurringGroupId: ride.recurringGroupId ?? null,
    createdAt: ride.createdAt.toISOString(),
  };
}

function formatBooking(booking: import("@workspace/db").Booking) {
  return {
    id: booking.id,
    rideId: booking.rideId,
    passengerName: booking.passengerName,
    passengerContact: booking.passengerContact,
    pickupIntersection: booking.pickupIntersection,
    seatsBooked: booking.seatsBooked,
    status: booking.status,
    notes: booking.notes ?? null,
    createdAt: booking.createdAt.toISOString(),
  };
}

export default router;
