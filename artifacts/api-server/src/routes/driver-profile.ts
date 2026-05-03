import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { ridesTable, bookingsTable, reviewsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/driver-profile", async (req, res) => {
  try {
    const contact = typeof req.query.contact === "string" ? req.query.contact.trim() : null;
    if (!contact) {
      res.status(400).json({ error: "Driver contact is required" });
      return;
    }

    const allRides = await db
      .select()
      .from(ridesTable)
      .where(eq(ridesTable.driverContact, contact));

    if (allRides.length === 0) {
      res.status(404).json({ error: "No rides found for this driver" });
      return;
    }

    const driverName = allRides[0].driverName;
    const completedRides = allRides.filter((r) => r.status === "completed");

    const completedRideIds = completedRides.map((r) => r.id);

    const allReviews =
      completedRideIds.length > 0
        ? await db
            .select()
            .from(reviewsTable)
            .where(
              sql`${reviewsTable.rideId} = ANY(${sql.raw(`ARRAY[${completedRideIds.join(",")}]::int[]`)})`
            )
        : [];

    const allBookings =
      completedRideIds.length > 0
        ? await db
            .select()
            .from(bookingsTable)
            .where(
              and(
                sql`${bookingsTable.rideId} = ANY(${sql.raw(`ARRAY[${completedRideIds.join(",")}]::int[]`)})`,
                eq(bookingsTable.status, "confirmed")
              )
            )
        : [];

    const totalReviews = allReviews.length;
    const averageRating =
      totalReviews > 0
        ? Number(
            (
              allReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews
            ).toFixed(1)
          )
        : null;

    const totalPassengersCarried = allBookings.reduce(
      (sum, b) => sum + b.seatsBooked,
      0
    );

    const ridesWithReviews = completedRides.map((ride) => {
      const rideReviews = allReviews.filter((r) => r.rideId === ride.id);
      const rideBookings = allBookings.filter((b) => b.rideId === ride.id);
      const totalPassengers = rideBookings.reduce(
        (sum, b) => sum + b.seatsBooked,
        0
      );
      return {
        id: ride.id,
        destination: ride.destination,
        departureDate: ride.departureDate,
        departureTime: ride.departureTime,
        pickupIntersection: ride.pickupIntersection,
        totalPassengers,
        reviews: rideReviews.map((r) => ({
          id: r.id,
          rideId: r.rideId,
          bookingId: r.bookingId,
          passengerName: r.passengerName,
          rating: r.rating,
          reviewText: r.reviewText ?? null,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    });

    res.json({
      driverName,
      driverContact: contact,
      averageRating,
      totalReviews,
      totalCompletedRides: completedRides.length,
      totalPassengersCarried,
      completedRides: ridesWithReviews,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get driver profile");
    res.status(500).json({ error: "Failed to get driver profile" });
  }
});

export default router;
