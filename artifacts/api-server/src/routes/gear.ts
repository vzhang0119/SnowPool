import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { gearListingsTable } from "@workspace/db";
import { eq, and, SQL } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const CreateGearListingBody = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  category: z.enum(["board", "boots", "bindings", "helmet", "goggles", "outerwear", "other"]),
  condition: z.enum(["new", "like_new", "good", "fair"]),
  listingType: z.enum(["sell", "trade", "both"]),
  price: z.number().min(0).optional().nullable(),
  tradeFor: z.string().optional().nullable(),
  location: z.string().min(2),
  contact: z.string().min(4),
});

const ListGearQuery = z.object({
  category: z.string().optional(),
  listingType: z.string().optional(),
  condition: z.string().optional(),
});

const DeleteParams = z.object({
  listingId: z.coerce.number().int().positive(),
});

function formatListing(l: import("@workspace/db").GearListing) {
  return {
    id: l.id,
    title: l.title,
    description: l.description,
    category: l.category,
    condition: l.condition,
    listingType: l.listingType,
    price: l.price ? Number(l.price) : null,
    tradeFor: l.tradeFor ?? null,
    location: l.location,
    contact: l.contact,
    createdAt: l.createdAt.toISOString(),
  };
}

router.get("/gear-listings", async (req, res) => {
  try {
    const parsed = ListGearQuery.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query" });
      return;
    }
    const { category, listingType, condition } = parsed.data;

    const conditions: SQL[] = [];
    if (category) conditions.push(eq(gearListingsTable.category, category));
    if (listingType) conditions.push(eq(gearListingsTable.listingType, listingType));
    if (condition) conditions.push(eq(gearListingsTable.condition, condition));

    const listings = await db
      .select()
      .from(gearListingsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(gearListingsTable.createdAt);

    res.json(listings.map(formatListing));
  } catch (err) {
    req.log.error({ err }, "Failed to list gear listings");
    res.status(500).json({ error: "Failed to list gear listings" });
  }
});

router.post("/gear-listings", async (req, res) => {
  try {
    const parsed = CreateGearListingBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid listing data", details: parsed.error.flatten() });
      return;
    }
    const data = parsed.data;
    const [listing] = await db
      .insert(gearListingsTable)
      .values({
        title: data.title,
        description: data.description,
        category: data.category,
        condition: data.condition,
        listingType: data.listingType,
        price: data.price != null ? String(data.price) : null,
        tradeFor: data.tradeFor ?? null,
        location: data.location,
        contact: data.contact,
      })
      .returning();
    res.status(201).json(formatListing(listing));
  } catch (err) {
    req.log.error({ err }, "Failed to create gear listing");
    res.status(500).json({ error: "Failed to create gear listing" });
  }
});

router.delete("/gear-listings/:listingId", async (req, res) => {
  try {
    const parsed = DeleteParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid listing ID" });
      return;
    }
    await db.delete(gearListingsTable).where(eq(gearListingsTable.id, parsed.data.listingId));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete gear listing");
    res.status(500).json({ error: "Failed to delete gear listing" });
  }
});

export { router as gearRouter };
