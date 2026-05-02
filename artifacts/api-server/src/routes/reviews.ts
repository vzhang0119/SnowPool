import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { reviewsTable, bookingsTable, ridesTable } from "@workspace/db";
import { eq, and, avg, count, sql } from "drizzle-orm";
import {
  ListRideReviewsParams,
  CreateReviewParams,
  CreateReviewBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/rides/:rideId/reviews", async (req, res) => {
  try {
    const parsed = ListRideReviewsParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid ride ID" });
      return;
    }
    const { rideId } = parsed.data;

    const reviews = await db.select().from(reviewsTable)
      .where(eq(reviewsTable.rideId, rideId))
      .orderBy(sql`${reviewsTable.createdAt} desc`);

    const [summary] = await db
      .select({ avg: avg(reviewsTable.rating), count: count() })
      .from(reviewsTable)
      .where(eq(reviewsTable.rideId, rideId));

    res.json({
      averageRating: summary.avg ? Number(Number(summary.avg).toFixed(1)) : null,
      totalReviews: summary.count,
      reviews: reviews.map(formatReview),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list reviews");
    res.status(500).json({ error: "Failed to list reviews" });
  }
});

router.post("/rides/:rideId/reviews", async (req, res) => {
  try {
    const paramsParsed = CreateReviewParams.safeParse(req.params);
    const bodyParsed = CreateReviewBody.safeParse(req.body);
    if (!paramsParsed.success || !bodyParsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    const { rideId } = paramsParsed.data;
    const { bookingId, passengerContact, rating, reviewText } = bodyParsed.data;

    const [ride] = await db.select().from(ridesTable).where(eq(ridesTable.id, rideId));
    if (!ride) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }
    if (ride.status !== "completed") {
      res.status(400).json({ error: "Reviews can only be submitted for completed rides" });
      return;
    }

    const [booking] = await db.select().from(bookingsTable)
      .where(and(eq(bookingsTable.id, bookingId), eq(bookingsTable.rideId, rideId)));
    if (!booking) {
      res.status(400).json({ error: "Booking not found for this ride" });
      return;
    }
    if (booking.passengerContact.toLowerCase() !== passengerContact.toLowerCase()) {
      res.status(400).json({ error: "Contact info does not match booking" });
      return;
    }

    const [existing] = await db.select().from(reviewsTable)
      .where(eq(reviewsTable.bookingId, bookingId));
    if (existing) {
      res.status(409).json({ error: "You have already reviewed this ride" });
      return;
    }

    const [review] = await db.insert(reviewsTable).values({
      rideId,
      bookingId,
      passengerName: booking.passengerName,
      passengerContact: booking.passengerContact,
      rating,
      reviewText: reviewText ?? null,
    }).returning();

    res.status(201).json(formatReview(review));
  } catch (err) {
    req.log.error({ err }, "Failed to create review");
    res.status(500).json({ error: "Failed to create review" });
  }
});

function formatReview(review: typeof reviewsTable.$inferSelect) {
  return {
    id: review.id,
    rideId: review.rideId,
    bookingId: review.bookingId,
    passengerName: review.passengerName,
    rating: review.rating,
    reviewText: review.reviewText ?? null,
    createdAt: review.createdAt.toISOString(),
  };
}

export default router;
