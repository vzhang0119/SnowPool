import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { ridesTable, recurringGroupsTable } from "@workspace/db";
import { eq, and, gte, inArray, sql } from "drizzle-orm";
import {
  CreateRecurringRideBody,
  GetRecurringGroupParams,
  CancelRecurringGroupParams,
  ListDriverRecurringGroupsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function generateDates(recurringDays: number[], weeksAhead = 8): string[] {
  const dates: string[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDate = new Date(today);
  endDate.setDate(endDate.getDate() + weeksAhead * 7);
  const cur = new Date(today);
  cur.setDate(cur.getDate() + 1);
  while (cur < endDate) {
    if (recurringDays.includes(cur.getDay())) {
      dates.push(cur.toISOString().split("T")[0]);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

router.post("/recurring-rides", async (req, res) => {
  try {
    const parsed = CreateRecurringRideBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }
    const data = parsed.data;
    const dates = generateDates(data.recurringDays);
    if (dates.length === 0) {
      res.status(400).json({ error: "No upcoming dates found for selected days" });
      return;
    }

    const [group] = await db
      .insert(recurringGroupsTable)
      .values({
        driverName: data.driverName,
        driverContact: data.driverContact,
        vehicleDescription: data.vehicleDescription,
        totalSeats: data.totalSeats,
        departureTime: data.departureTime,
        pickupIntersection: data.pickupIntersection,
        destination: data.destination,
        pricePerPerson: String(data.pricePerPerson),
        notes: data.notes ?? null,
        recurringDays: data.recurringDays,
      })
      .returning();

    const rideInserts = dates.map((date) => ({
      driverName: data.driverName,
      driverContact: data.driverContact,
      vehicleDescription: data.vehicleDescription,
      totalSeats: data.totalSeats,
      availableSeats: data.totalSeats,
      departureDate: date,
      departureTime: data.departureTime,
      pickupIntersection: data.pickupIntersection,
      destination: data.destination,
      pricePerPerson: String(data.pricePerPerson),
      notes: data.notes ?? null,
      status: "open" as const,
      recurringGroupId: group.id,
    }));

    const rides = await db.insert(ridesTable).values(rideInserts).returning();

    res.status(201).json({
      recurringGroupId: group.id,
      totalCreated: rides.length,
      rides: rides.map(formatRide),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create recurring ride");
    res.status(500).json({ error: "Failed to create recurring ride series" });
  }
});

router.get("/recurring-groups/:groupId", async (req, res) => {
  try {
    const parsed = GetRecurringGroupParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid group ID" });
      return;
    }
    const { groupId } = parsed.data;
    const [group] = await db
      .select()
      .from(recurringGroupsTable)
      .where(eq(recurringGroupsTable.id, groupId));
    if (!group) {
      res.status(404).json({ error: "Recurring group not found" });
      return;
    }
    const rides = await db
      .select()
      .from(ridesTable)
      .where(eq(ridesTable.recurringGroupId, groupId));

    const today = new Date().toISOString().split("T")[0];
    const upcomingCount = rides.filter(
      (r) => r.departureDate >= today && r.status !== "cancelled"
    ).length;
    const cancelledCount = rides.filter((r) => r.status === "cancelled").length;

    res.json({
      group: formatGroup(group),
      rides: rides.map(formatRide),
      upcomingCount,
      cancelledCount,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get recurring group");
    res.status(500).json({ error: "Failed to get recurring group" });
  }
});

router.delete("/recurring-groups/:groupId", async (req, res) => {
  try {
    const parsed = CancelRecurringGroupParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid group ID" });
      return;
    }
    const { groupId } = parsed.data;
    const [group] = await db
      .select()
      .from(recurringGroupsTable)
      .where(eq(recurringGroupsTable.id, groupId));
    if (!group) {
      res.status(404).json({ error: "Recurring group not found" });
      return;
    }

    const today = new Date().toISOString().split("T")[0];
    const result = await db
      .update(ridesTable)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(ridesTable.recurringGroupId, groupId),
          gte(ridesTable.departureDate, today),
          sql`${ridesTable.status} NOT IN ('completed', 'in_progress', 'cancelled')`
        )
      )
      .returning();

    res.json({ cancelledCount: result.length });
  } catch (err) {
    req.log.error({ err }, "Failed to cancel recurring group");
    res.status(500).json({ error: "Failed to cancel recurring group" });
  }
});

router.get("/driver-recurring-groups", async (req, res) => {
  try {
    const parsed = ListDriverRecurringGroupsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Driver contact is required" });
      return;
    }
    const { contact } = parsed.data;
    const groups = await db
      .select()
      .from(recurringGroupsTable)
      .where(eq(recurringGroupsTable.driverContact, contact));

    if (groups.length === 0) {
      res.json([]);
      return;
    }

    const groupIds = groups.map((g) => g.id);
    const allRides = await db
      .select()
      .from(ridesTable)
      .where(inArray(ridesTable.recurringGroupId, groupIds));

    const today = new Date().toISOString().split("T")[0];
    const result = groups.map((group) => {
      const rides = allRides.filter((r) => r.recurringGroupId === group.id);
      const upcomingCount = rides.filter(
        (r) => r.departureDate >= today && r.status !== "cancelled"
      ).length;
      const cancelledCount = rides.filter((r) => r.status === "cancelled").length;
      return {
        group: formatGroup(group),
        rides: rides.map(formatRide),
        upcomingCount,
        cancelledCount,
      };
    });

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to list driver recurring groups");
    res.status(500).json({ error: "Failed to list driver recurring groups" });
  }
});

function formatGroup(group: typeof recurringGroupsTable.$inferSelect) {
  return {
    id: group.id,
    driverName: group.driverName,
    driverContact: group.driverContact,
    vehicleDescription: group.vehicleDescription,
    totalSeats: group.totalSeats,
    departureTime: group.departureTime,
    pickupIntersection: group.pickupIntersection,
    destination: group.destination,
    pricePerPerson: Number(group.pricePerPerson),
    notes: group.notes ?? null,
    recurringDays: group.recurringDays,
    createdAt: group.createdAt.toISOString(),
  };
}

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

export default router;
