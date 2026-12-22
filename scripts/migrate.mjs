import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { loadPg } from "./lib/load-pg.mjs";

const { Client } = loadPg();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function isForwardMigration(file) {
  return (
    file.endsWith(".sql") &&
    !file.endsWith(".down.sql") &&
    !file.endsWith(".rollback.sql") &&
    !file.endsWith(".validate.sql")
  );
}

async function runMigrations() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to apply migrations.");
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    await client.query(`
            CREATE TABLE IF NOT EXISTS migration_history (
                id SERIAL PRIMARY KEY,
                migration_name VARCHAR(255) UNIQUE NOT NULL,
                checksum VARCHAR(64) NOT NULL,
                applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `);

    const migrationsDir = path.join(root, "db/migrations");
    const files = fs.readdirSync(migrationsDir).filter(isForwardMigration).sort();

    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      const content = fs.readFileSync(filePath, "utf8");
      const checksum = crypto.createHash("sha256").update(content).digest("hex");

      const { rows } = await client.query(
        "SELECT checksum FROM migration_history WHERE migration_name = $1",
        [file],
      );

      if (rows.length > 0) {
        if (rows[0].checksum !== checksum) {
          throw new Error(
            `Checksum mismatch for applied migration: ${file}. It has been modified!`,
          );
        }
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      console.log(`Applying migration: ${file}`);
      await client.query("BEGIN");
      try {
        await client.query(content);
        await client.query(
          "INSERT INTO migration_history (migration_name, checksum) VALUES ($1, $2)",
          [file, checksum],
        );
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
    console.log("All migrations applied successfully.");
  } finally {
    await client.end();
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
