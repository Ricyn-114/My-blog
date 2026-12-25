import "server-only";
import { PrismaClient } from "@prisma/client";
import { databaseUrl } from "./location.mjs";

const local = globalThis as typeof globalThis & { ricynDb?: PrismaClient };
export const postgres = /^(postgres|postgresql):\/\//.test(process.env.DATABASE_URL ?? "");
if (process.env.VERCEL === "1" && !postgres) {
  throw new Error("Vercel requires a persistent PostgreSQL DATABASE_URL.");
}
export const db = local.ricynDb ?? new PrismaClient({
  datasourceUrl: postgres ? process.env.DATABASE_URL : databaseUrl,
});
if (process.env.NODE_ENV !== "production") local.ricynDb = db;
