import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import fs from "fs";
import path from "path";

// Ensure data directory exists
const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const sqlitePath = path.join(dataDir, "listing_studio.sqlite");
const sqlite = new Database(sqlitePath, { timeout: 10000 });
sqlite.pragma("busy_timeout = 10000");
try {
  sqlite.pragma("journal_mode = WAL");
} catch (e) {}

export const db = drizzle(sqlite, { schema });
export { sqlite };
