import mysql from "mysql2/promise";
import { readFileSync } from "fs";
import { config } from "dotenv";
config();

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL not set");

const conn = await mysql.createConnection(url);

try {
  // 1. Add expiresAt to filter_presets (ignore if already exists)
  try {
    await conn.execute(`ALTER TABLE \`filter_presets\` ADD \`expiresAt\` timestamp DEFAULT null`);
    console.log("✓ expiresAt column added to filter_presets");
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") {
      console.log("✓ expiresAt column already exists, skipping");
    } else {
      throw e;
    }
  }

  // 2. Create filter_preset_uses table
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS \`filter_preset_uses\` (
      \`id\` int AUTO_INCREMENT NOT NULL,
      \`presetId\` int NOT NULL,
      \`userId\` int NOT NULL,
      \`tenantId\` int NOT NULL,
      \`usedAt\` timestamp NOT NULL DEFAULT (now()),
      CONSTRAINT \`filter_preset_uses_id\` PRIMARY KEY(\`id\`)
    )
  `);
  console.log("✓ filter_preset_uses table created (or already exists)");

  // 3. Add foreign keys (idempotent)
  for (const [name, sql] of [
    ["filter_preset_uses_presetId_fk",
      "ALTER TABLE `filter_preset_uses` ADD CONSTRAINT `filter_preset_uses_presetId_filter_presets_id_fk` FOREIGN KEY (`presetId`) REFERENCES `filter_presets`(`id`) ON DELETE cascade ON UPDATE no action"],
    ["filter_preset_uses_userId_fk",
      "ALTER TABLE `filter_preset_uses` ADD CONSTRAINT `filter_preset_uses_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action"],
    ["filter_preset_uses_tenantId_fk",
      "ALTER TABLE `filter_preset_uses` ADD CONSTRAINT `filter_preset_uses_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action"],
  ]) {
    try {
      await conn.execute(sql);
      console.log(`✓ FK ${name} added`);
    } catch (e) {
      if (e.code === "ER_DUP_KEYNAME" || e.message?.includes("Duplicate key name")) {
        console.log(`✓ FK ${name} already exists`);
      } else {
        throw e;
      }
    }
  }

  // 4. Add indexes (idempotent)
  for (const [name, sql] of [
    ["idx_fpu_presetId", "CREATE INDEX `idx_fpu_presetId` ON `filter_preset_uses` (`presetId`)"],
    ["idx_fpu_tenantId_userId", "CREATE INDEX `idx_fpu_tenantId_userId` ON `filter_preset_uses` (`tenantId`, `userId`)"],
  ]) {
    try {
      await conn.execute(sql);
      console.log(`✓ Index ${name} created`);
    } catch (e) {
      console.log(`✓ Index ${name} already exists`);
    }
  }

  console.log("\n✅ Round 5d migration complete");
} finally {
  await conn.end();
}
