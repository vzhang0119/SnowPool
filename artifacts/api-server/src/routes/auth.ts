import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { verificationCodesTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const RequestCodeBody = z.object({
  contact: z.string().min(4, "Contact must be at least 4 characters"),
});

const VerifyCodeBody = z.object({
  contact: z.string().min(4),
  code: z.string().length(6),
});

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

router.post("/auth/request-code", async (req, res) => {
  try {
    const parsed = RequestCodeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid contact" });
      return;
    }

    const { contact } = parsed.data;
    const normalised = contact.trim().toLowerCase();

    // Rate limit: max 1 request per 60s per contact
    const recentCutoff = new Date(Date.now() - 60_000);
    const [recent] = await db
      .select({ id: verificationCodesTable.id })
      .from(verificationCodesTable)
      .where(
        and(
          eq(verificationCodesTable.contact, normalised),
          gt(verificationCodesTable.createdAt, recentCutoff)
        )
      );

    if (recent) {
      res.status(429).json({ error: "Please wait 60 seconds before requesting another code." });
      return;
    }

    // Invalidate any existing unused codes for this contact
    await db
      .update(verificationCodesTable)
      .set({ used: true })
      .where(
        and(
          eq(verificationCodesTable.contact, normalised),
          eq(verificationCodesTable.used, false)
        )
      );

    const code = generateCode();
    const expiresAt = new Date(Date.now() + 10 * 60_000); // 10 minutes

    await db.insert(verificationCodesTable).values({
      contact: normalised,
      code,
      expiresAt,
      used: false,
    });

    req.log.info({ contact: normalised }, "Verification code requested");

    // In production, send via SMS/email here.
    // For now, return the code directly (dev mode).
    res.json({
      success: true,
      devCode: code, // Remove this field when real SMS/email delivery is wired up
      message: "Code generated. In production this would be sent via SMS/email.",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to request verification code");
    res.status(500).json({ error: "Failed to generate verification code" });
  }
});

router.post("/auth/verify-code", async (req, res) => {
  try {
    const parsed = VerifyCodeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Contact and a 6-digit code are required." });
      return;
    }

    const { contact, code } = parsed.data;
    const normalised = contact.trim().toLowerCase();
    const now = new Date();

    const [record] = await db
      .select()
      .from(verificationCodesTable)
      .where(
        and(
          eq(verificationCodesTable.contact, normalised),
          eq(verificationCodesTable.code, code),
          eq(verificationCodesTable.used, false),
          gt(verificationCodesTable.expiresAt, now)
        )
      );

    if (!record) {
      res.status(400).json({ error: "Invalid or expired code. Please request a new one." });
      return;
    }

    // Mark as used
    await db
      .update(verificationCodesTable)
      .set({ used: true })
      .where(eq(verificationCodesTable.id, record.id));

    req.log.info({ contact: normalised }, "Contact verified");

    res.json({
      success: true,
      contact: contact.trim(),
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to verify code");
    res.status(500).json({ error: "Failed to verify code" });
  }
});

export { router as authRouter };
