import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { db, sqlite } from "./index";
import path from "path";

export function runMigrations() {
  const migrationsFolder = path.resolve(process.cwd(), "server/db/migrations");
  try {
    migrate(db, { migrationsFolder });
    console.log("[DB] Migrations applied successfully.");
  } catch (error) {
    console.error("[DB] Migration error:", error);
    throw error;
  }
}

// If executed directly
if (require.main === module) {
  runMigrations();
  sqlite.close();
}
