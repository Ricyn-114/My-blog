import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { databaseUrl, dataDir } from "../src/server/location.mjs";

const require = createRequire(import.meta.url);
await mkdir(dataDir, { recursive: true, mode: 0o700 });
const cli = path.join(path.dirname(require.resolve("prisma/package.json")), require("prisma/package.json").bin.prisma);
execFileSync(process.execPath, [cli, "migrate", "deploy"], {
  env: { ...process.env, RICYN_DATABASE_URL: databaseUrl }, stdio: "inherit",
});
