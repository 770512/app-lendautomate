import { createConnection } from "mysql2/promise";
import { readFileSync } from "fs";

const sql = `ALTER TABLE \`filter_presets\` ADD \`sharedWithTeamIds\` text DEFAULT NULL`;

const conn = await createConnection(process.env.DATABASE_URL);
try {
  await conn.execute(sql);
  console.log("✅ sharedWithTeamIds column added to filter_presets");
} catch (err) {
  if (err.code === "ER_DUP_FIELDNAME") {
    console.log("ℹ️  Column already exists, skipping");
  } else {
    throw err;
  }
} finally {
  await conn.end();
}
