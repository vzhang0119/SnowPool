import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bookingsTable, ridesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreateBookingBody,
  CreateBookingParams,
  UpdateBookingBody,
  UpdateBookingParams,
  CancelBookingParams,
  ListRideBookingsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/rides/:rideId/bookings", async (req, res) => {
  try {
    const parsed = ListRideBookingsParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid ride ID" });
      return;
    }
    const bookings = await db.select().from(bookingsTable).where(eq(bookingsTable.rideId, parsed.data.rideId));
    res.json(bookings.map(formatBooking));
  } catch (err) {
    req.log.error({ err }, "Failed to list bookings");
    res.status(500).json({ error: "Failed to list bookings" });
  }
});

router.post("/rides/:rideId/bookings", async (req, res) => {
  try {
    const paramsParsed = CreateBookingParams.safeParse(req.params);
    const bodyParsed = CreateBookingBody.safeParse(req.body);
    if (!paramsParsed.success || !bodyParsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const { rideId } = paramsParsed.data;
    const data = bodyParsed.data;

    const [ride] = await db.select().from(ridesTable).where(eq(ridesTable.id, rideId));
    if (!ride) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }
    if (ride.status !== "open") {
      res.status(400).json({ error: "Ride is not available for booking" });
      return;
    }
    if (ride.availableSeats < data.seatsBooked) {
      res.status(400).json({ error: `Only ${ride.availableSeats} seat(s) available` });
      return;
    }

    const [booking] = await db.insert(bookingsTable).values({
      rideId,
      passengerName: data.passengerName,
      passengerContact: data.passengerContact,
      pickupIntersection: data.pickupIntersection,
      seatsBooked: data.seatsBooked,
      status: "pending",
      notes: data.notes ?? null,
    }).returning();

    const newAvailable = ride.availableSeats - data.seatsBooked;
    await db.update(ridesTable)
      .set({
        availableSeats: newAvailable,
        status: newAvailable === 0 ? "full" : "open",
      })
      .where(eq(ridesTable.id, rideId));

    res.status(201).json(formatBooking(booking));
  } catch (err) {
    req.log.error({ err }, "Failed to create booking");
    res.status(500).json({ error: "Failed to create booking" });
  }
});

router.patch("/bookings/:bookingId", async (req, res) => {
  try {
    const paramsParsed = UpdateBookingParams.safeParse(req.params);
    const bodyParsed = UpdateBookingBody.safeParse(req.body);
    if (!paramsParsed.success || !bodyParsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const [booking] = await db.update(bookingsTable)
      .set({ status: bodyParsed.data.status })
      .where(eq(bookingsTable.id, paramsParsed.data.bookingId))
      .returning();
    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }
    res.json(formatBooking(booking));
  } catch (err) {
    req.log.error({ err }, "Failed to update booking");
    res.status(500).json({ error: "Failed to update booking" });
  }
});

router.delete("/bookings/:bookingId", async (req, res) => {
  try {
    const parsed = CancelBookingParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid booking ID" });
      return;
    }
    const [booking] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, parsed.data.bookingId));
    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }

    await db.delete(bookingsTable).where(eq(bookingsTable.id, parsed.data.bookingId));

    // Restore available seats on the ride if booking was not already cancelled
    if (booking.status !== "cancelled") {
      const [ride] = await db.select().from(ridesTable).where(eq(ridesTable.id, booking.rideId));
      if (ride && ride.status !== "cancelled") {
        const restored = ride.availableSeats + booking.seatsBooked;
        await db.update(ridesTable)
          .set({ availableSeats: Math.min(restored, ride.totalSeats), status: "open" })
          .where(eq(ridesTable.id, booking.rideId));
      }
    }

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to cancel booking");
    res.status(500).json({ error: "Failed to cancel booking" });
  }
});

function formatBooking(booking: typeof bookingsTable.$inferSelect) {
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
