import path from "node:path";
import os from "node:os";

export const dataDir = path.resolve(/* turbopackIgnore: true */ process.env.RICYN_DATA_DIR ||
  path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), ".local", "share"), "ricyn-site"));
export const databaseUrl = "file:" + path.join(dataDir, "site.db").replaceAll("\\", "/");
