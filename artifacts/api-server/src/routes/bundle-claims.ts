import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bundleClaimsTable, instructorsTable, bookingsTable, ridesTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const CreateBundleClaimBody = z.object({
  instructorId: z.number().int().positive(),
  bookingId: z.number().int().positive(),
  dealType: z.enum(["carpool_bundle", "rider_bundle"]),
  studentName: z.string().min(2),
  studentContact: z.string().min(4),
});

const CodeParams = z.object({ code: z.string().min(1) });
const InstructorIdParams = z.object({ instructorId: z.coerce.number().int().positive() });

function generateCode(instructorId: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 6; i++) rand += chars[Math.floor(Math.random() * chars.length)];
  return `SNOW-${instructorId}-${rand}`;
}

function formatClaim(c: import("@workspace/db").BundleClaim) {
  return {
    id: c.id,
    instructorId: c.instructorId,
    bookingId: c.bookingId,
    dealType: c.dealType,
    studentName: c.studentName,
    studentContact: c.studentContact,
    discountPercent: c.discountPercent,
    discountCode: c.discountCode,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
  };
}

router.get("/bundle-claims", async (req, res) => {
  try {
    const raw = typeof req.query.bookingIds === "string" ? req.query.bookingIds : "";
    const ids = raw.split(",").map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n) && n > 0);

    if (ids.length === 0) {
      res.json([]);
      return;
    }

    const claims = await db
      .select()
      .from(bundleClaimsTable)
      .where(inArray(bundleClaimsTable.bookingId, ids))
      .orderBy(bundleClaimsTable.createdAt);

    const enriched = await Promise.all(
      claims.map(async (claim) => {
        const [instructor] = await db
          .select({ name: instructorsTable.name, contact: instructorsTable.contact })
          .from(instructorsTable)
          .where(eq(instructorsTable.id, claim.instructorId));

        const [booking] = await db
          .select({
            id: bookingsTable.id,
            passengerName: bookingsTable.passengerName,
            passengerContact: bookingsTable.passengerContact,
            status: bookingsTable.status,
            rideId: bookingsTable.rideId,
          })
          .from(bookingsTable)
          .where(eq(bookingsTable.id, claim.bookingId));

        const [ride] = booking
          ? await db
              .select({ destination: ridesTable.destination, departureDate: ridesTable.departureDate })
              .from(ridesTable)
              .where(eq(ridesTable.id, booking.rideId))
          : [null];

        return {
          ...formatClaim(claim),
          instructor: instructor ? { name: instructor.name, contact: instructor.contact } : null,
          booking: booking
            ? {
                id: booking.id,
                passengerName: booking.passengerName,
                passengerContact: booking.passengerContact,
                status: booking.status,
                destination: ride?.destination ?? null,
                departureDate: ride?.departureDate ?? null,
              }
            : null,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Failed to list bundle claims by bookings");
    res.status(500).json({ error: "Failed to list bundle claims" });
  }
});

router.post("/bundle-claims", async (req, res) => {
  try {
    const parsed = CreateBundleClaimBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid claim data", details: parsed.error.flatten() });
      return;
    }
    const { instructorId, bookingId, dealType, studentName, studentContact } = parsed.data;

    // Verify instructor exists and has the requested deal
    const [instructor] = await db
      .select()
      .from(instructorsTable)
      .where(eq(instructorsTable.id, instructorId));

    if (!instructor) {
      res.status(400).json({ error: "Instructor not found" });
      return;
    }

    const discountPercent =
      dealType === "carpool_bundle"
        ? instructor.carpoolBundleDiscount
        : instructor.riderBundleDiscount;

    if (!discountPercent) {
      res.status(400).json({ error: `This instructor does not offer a ${dealType === "carpool_bundle" ? "carpool bundle" : "rider"} discount` });
      return;
    }

    // Verify booking exists and is confirmed
    const [booking] = await db
      .select({ id: bookingsTable.id, status: bookingsTable.status, passengerName: bookingsTable.passengerName })
      .from(bookingsTable)
      .where(eq(bookingsTable.id, bookingId));

    if (!booking) {
      res.status(400).json({ error: "Booking not found. Please check your booking ID." });
      return;
    }

    if (booking.status === "cancelled") {
      res.status(400).json({ error: "This booking has been cancelled and is not eligible for a bundle deal." });
      return;
    }

    // Check for duplicate claim (same booking + instructor + deal type)
    const [existing] = await db
      .select({ id: bundleClaimsTable.id })
      .from(bundleClaimsTable)
      .where(
        and(
          eq(bundleClaimsTable.instructorId, instructorId),
          eq(bundleClaimsTable.bookingId, bookingId),
          eq(bundleClaimsTable.dealType, dealType)
        )
      );

    if (existing) {
      res.status(409).json({ error: "A discount claim already exists for this booking and instructor." });
      return;
    }

    // Generate unique code
    let discountCode = generateCode(instructorId);
    let attempts = 0;
    while (attempts < 5) {
      const [dupe] = await db
        .select({ id: bundleClaimsTable.id })
        .from(bundleClaimsTable)
        .where(eq(bundleClaimsTable.discountCode, discountCode));
      if (!dupe) break;
      discountCode = generateCode(instructorId);
      attempts++;
    }

    const [claim] = await db
      .insert(bundleClaimsTable)
      .values({
        instructorId,
        bookingId,
        dealType,
        studentName,
        studentContact,
        discountPercent,
        discountCode,
        status: "pending",
      })
      .returning();

    res.status(201).json(formatClaim(claim));
  } catch (err) {
    req.log.error({ err }, "Failed to create bundle claim");
    res.status(500).json({ error: "Failed to create bundle claim" });
  }
});

router.get("/bundle-claims/verify/:code", async (req, res) => {
  try {
    const parsed = CodeParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid code" });
      return;
    }

    const [claim] = await db
      .select()
      .from(bundleClaimsTable)
      .where(eq(bundleClaimsTable.discountCode, parsed.data.code));

    if (!claim) {
      res.status(404).json({ error: "Discount code not found" });
      return;
    }

    const [instructor] = await db
      .select({ name: instructorsTable.name, contact: instructorsTable.contact })
      .from(instructorsTable)
      .where(eq(instructorsTable.id, claim.instructorId));

    const [booking] = await db
      .select({
        id: bookingsTable.id,
        passengerName: bookingsTable.passengerName,
        passengerContact: bookingsTable.passengerContact,
        status: bookingsTable.status,
        rideId: bookingsTable.rideId,
      })
      .from(bookingsTable)
      .where(eq(bookingsTable.id, claim.bookingId));

    const [ride] = booking
      ? await db
          .select({ destination: ridesTable.destination, departureDate: ridesTable.departureDate })
          .from(ridesTable)
          .where(eq(ridesTable.id, booking.rideId))
      : [null];

    res.json({
      ...formatClaim(claim),
      instructor: instructor ? { name: instructor.name, contact: instructor.contact } : null,
      booking: booking
        ? {
            id: booking.id,
            passengerName: booking.passengerName,
            passengerContact: booking.passengerContact,
            status: booking.status,
            destination: ride?.destination ?? null,
            departureDate: ride?.departureDate ?? null,
          }
        : null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to verify bundle claim");
    res.status(500).json({ error: "Failed to verify bundle claim" });
  }
});

router.post("/bundle-claims/verify/:code/mark-used", async (req, res) => {
  try {
    const parsed = CodeParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid code" });
      return;
    }

    const [claim] = await db
      .select()
      .from(bundleClaimsTable)
      .where(eq(bundleClaimsTable.discountCode, parsed.data.code));

    if (!claim) {
      res.status(404).json({ error: "Discount code not found" });
      return;
    }

    const [updated] = await db
      .update(bundleClaimsTable)
      .set({ status: "used" })
      .where(eq(bundleClaimsTable.discountCode, parsed.data.code))
      .returning();

    res.json(formatClaim(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to mark claim as used");
    res.status(500).json({ error: "Failed to mark claim as used" });
  }
});

router.get("/instructors/:instructorId/bundle-claims", async (req, res) => {
  try {
    const parsed = InstructorIdParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid instructor ID" });
      return;
    }

    const claims = await db
      .select()
      .from(bundleClaimsTable)
      .where(eq(bundleClaimsTable.instructorId, parsed.data.instructorId))
      .orderBy(bundleClaimsTable.createdAt);

    // Enrich with booking/ride info
    const enriched = await Promise.all(
      claims.map(async (claim) => {
        const [booking] = await db
          .select({
            id: bookingsTable.id,
            passengerName: bookingsTable.passengerName,
            passengerContact: bookingsTable.passengerContact,
            status: bookingsTable.status,
            rideId: bookingsTable.rideId,
          })
          .from(bookingsTable)
          .where(eq(bookingsTable.id, claim.bookingId));

        const [ride] = booking
          ? await db
              .select({ destination: ridesTable.destination, departureDate: ridesTable.departureDate })
              .from(ridesTable)
              .where(eq(ridesTable.id, booking.rideId))
          : [null];

        return {
          ...formatClaim(claim),
          instructor: null,
          booking: booking
            ? {
                id: booking.id,
                passengerName: booking.passengerName,
                passengerContact: booking.passengerContact,
                status: booking.status,
                destination: ride?.destination ?? null,
                departureDate: ride?.departureDate ?? null,
              }
            : null,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Failed to list instructor bundle claims");
    res.status(500).json({ error: "Failed to list bundle claims" });
  }
});

export { router as bundleClaimsRouter };
