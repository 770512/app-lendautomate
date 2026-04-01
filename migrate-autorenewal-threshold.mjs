import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const connection = await mysql.createConnection(DATABASE_URL);
const db = drizzle(connection);

console.log("[migrate] Adding presetAutoRenewThreshold to tenant_settings...");
await connection.execute(
  "ALTER TABLE `tenant_settings` ADD `presetAutoRenewThreshold` int DEFAULT 0 NOT NULL"
);
console.log("[migrate] Migration complete.");

await connection.end();
