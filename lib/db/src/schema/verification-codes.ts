import { pgTable, serial, text, timestamp, boolean } from "drizzle-orm/pg-core";

export const verificationCodesTable = pgTable("verification_codes", {
  id: serial("id").primaryKey(),
  contact: text("contact").notNull(),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type VerificationCode = typeof verificationCodesTable.$inferSelect;
