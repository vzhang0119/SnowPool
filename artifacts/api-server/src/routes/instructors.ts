import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { instructorsTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const CreateInstructorBody = z.object({
  name: z.string().min(2),
  contact: z.string().min(4),
  bio: z.string().min(10),
  specialties: z.array(z.string()).min(1),
  skillLevels: z.array(z.enum(["beginner", "intermediate", "advanced"])).min(1),
  resorts: z.array(z.string()).min(1),
  languages: z.array(z.string()).min(1),
  pricePerHour: z.number().min(0),
  yearsExperience: z.number().int().min(0),
  certifications: z.string().optional().nullable(),
  carpoolBundleDiscount: z.number().int().min(1).max(100).optional().nullable(),
  riderBundleDiscount: z.number().int().min(1).max(100).optional().nullable(),
});

const ListInstructorsQuery = z.object({
  skillLevel: z.string().optional(),
  resort: z.string().optional(),
  language: z.string().optional(),
});

function formatInstructor(i: import("@workspace/db").Instructor) {
  return {
    id: i.id,
    name: i.name,
    contact: i.contact,
    bio: i.bio,
    specialties: i.specialties,
    skillLevels: i.skillLevels,
    resorts: i.resorts,
    languages: i.languages,
    pricePerHour: Number(i.pricePerHour),
    yearsExperience: i.yearsExperience,
    certifications: i.certifications ?? null,
    carpoolBundleDiscount: i.carpoolBundleDiscount ?? null,
    riderBundleDiscount: i.riderBundleDiscount ?? null,
    createdAt: i.createdAt.toISOString(),
  };
}

router.get("/instructors", async (req, res) => {
  try {
    const parsed = ListInstructorsQuery.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query" });
      return;
    }
    const { skillLevel, resort, language } = parsed.data;

    let query = db.select().from(instructorsTable).$dynamic();

    if (skillLevel) {
      query = query.where(sql`${instructorsTable.skillLevels} @> ARRAY[${skillLevel}]::text[]`);
    }
    if (resort) {
      query = query.where(sql`${instructorsTable.resorts} @> ARRAY[${resort}]::text[]`);
    }
    if (language) {
      query = query.where(sql`${instructorsTable.languages} @> ARRAY[${language}]::text[]`);
    }

    const instructors = await query.orderBy(instructorsTable.createdAt);
    res.json(instructors.map(formatInstructor));
  } catch (err) {
    req.log.error({ err }, "Failed to list instructors");
    res.status(500).json({ error: "Failed to list instructors" });
  }
});

router.post("/instructors", async (req, res) => {
  try {
    const parsed = CreateInstructorBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid instructor data", details: parsed.error.flatten() });
      return;
    }
    const data = parsed.data;
    const [instructor] = await db
      .insert(instructorsTable)
      .values({
        name: data.name,
        contact: data.contact,
        bio: data.bio,
        specialties: data.specialties,
        skillLevels: data.skillLevels,
        resorts: data.resorts,
        languages: data.languages,
        pricePerHour: String(data.pricePerHour),
        yearsExperience: data.yearsExperience,
        certifications: data.certifications ?? null,
        carpoolBundleDiscount: data.carpoolBundleDiscount ?? null,
        riderBundleDiscount: data.riderBundleDiscount ?? null,
      })
      .returning();
    res.status(201).json(formatInstructor(instructor));
  } catch (err) {
    req.log.error({ err }, "Failed to create instructor");
    res.status(500).json({ error: "Failed to create instructor" });
  }
});

export { router as instructorsRouter };
