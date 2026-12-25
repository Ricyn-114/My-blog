import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const pooled = process.env.DATABASE_URL;
const direct = process.env.DATABASE_URL_UNPOOLED || pooled;
if (!/^postgres(?:ql)?:\/\//.test(pooled ?? "")) {
  throw new Error("Connect the project's PostgreSQL database before building.");
}

const temp = mkdtempSync(path.resolve("prisma/.vercel-"));
const prisma = require.resolve("prisma/build/index.js");
const next = require.resolve("next/dist/bin/next");
try {
  const schemaPath = path.join(temp, "schema.prisma");
  const base = readFileSync("prisma/schema.prisma", "utf8")
    .replace('provider = "sqlite"', 'provider = "postgresql"')
    .replace('env("RICYN_DATABASE_URL")', 'env("DATABASE_URL")');
  writeFileSync(schemaPath, base + `
model GuestMessage {
  id       Int    @id @default(autoincrement())
  nickname String
  body     String
  created  BigInt
  hidden   Int    @default(0)

  @@index([hidden, id])
}

model CaptchaChallenge {
  id      String @id
  answer  String
  expires BigInt

  @@index([expires])
}

model CaptchaMinute {
  minute BigInt @id
  count  Int
}
`);
  // Prisma refuses a potentially destructive push without explicit flags.
  execFileSync(process.execPath, [prisma, "db", "push", "--skip-generate", "--schema", schemaPath], {
    env: { ...process.env, DATABASE_URL: direct }, stdio: "inherit",
  });
  execFileSync(process.execPath, [prisma, "generate", "--schema", schemaPath], {
    env: { ...process.env, PRISMA_GENERATE_SKIP_AUTOINSTALL: "true" }, stdio: "inherit",
  });
} finally {
  rmSync(temp, { recursive: true, force: true });
}
execFileSync(process.execPath, [next, "build", "--webpack"], { stdio: "inherit" });
