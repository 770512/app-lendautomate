import { createConnection } from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const conn = await createConnection(process.env.DATABASE_URL);

const statements = [
  `CREATE TABLE IF NOT EXISTS \`help_search_analytics\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`tenantId\` int NOT NULL,
    \`userId\` int,
    \`query\` varchar(512) NOT NULL,
    \`resultCount\` int NOT NULL DEFAULT 0,
    \`clickedRoute\` varchar(128),
    \`clickedSection\` varchar(255),
    \`source\` varchar(32) NOT NULL DEFAULT 'guide',
    \`timestamp\` timestamp NOT NULL DEFAULT (now()),
    CONSTRAINT \`help_search_analytics_id\` PRIMARY KEY(\`id\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`help_videos\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`tenantId\` int NOT NULL,
    \`route\` varchar(128) NOT NULL,
    \`sectionTitle\` varchar(255),
    \`embedUrl\` varchar(1024) NOT NULL,
    \`title\` varchar(255) NOT NULL,
    \`description\` text,
    \`duration\` varchar(16),
    \`thumbnailUrl\` varchar(1024),
    \`displayOrder\` int NOT NULL DEFAULT 0,
    \`createdAt\` timestamp NOT NULL DEFAULT (now()),
    \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT \`help_videos_id\` PRIMARY KEY(\`id\`)
  )`,
  `ALTER TABLE \`help_search_analytics\` ADD CONSTRAINT \`help_search_analytics_tenantId_tenants_id_fk\` FOREIGN KEY (\`tenantId\`) REFERENCES \`tenants\`(\`id\`) ON DELETE cascade ON UPDATE no action`,
  `ALTER TABLE \`help_search_analytics\` ADD CONSTRAINT \`help_search_analytics_userId_users_id_fk\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE set null ON UPDATE no action`,
  `ALTER TABLE \`help_videos\` ADD CONSTRAINT \`help_videos_tenantId_tenants_id_fk\` FOREIGN KEY (\`tenantId\`) REFERENCES \`tenants\`(\`id\`) ON DELETE cascade ON UPDATE no action`,
  `CREATE INDEX IF NOT EXISTS \`idx_hsa_tenantId_timestamp\` ON \`help_search_analytics\` (\`tenantId\`,\`timestamp\`)`,
  `CREATE INDEX IF NOT EXISTS \`idx_hsa_tenantId_query\` ON \`help_search_analytics\` (\`tenantId\`,\`query\`)`,
  `CREATE INDEX IF NOT EXISTS \`idx_hv_tenantId_route\` ON \`help_videos\` (\`tenantId\`,\`route\`)`,
];

for (const sql of statements) {
  try {
    await conn.execute(sql);
    console.log("OK:", sql.slice(0, 60).replace(/\s+/g, " ").trim() + "...");
  } catch (e) {
    if (e.code === "ER_DUP_KEYNAME" || e.code === "ER_TABLE_EXISTS_ERROR" || e.code === "ER_FK_DUP_NAME") {
      console.log("SKIP (already exists):", e.code);
    } else {
      console.error("FAIL:", e.message);
      process.exit(1);
    }
  }
}

await conn.end();
console.log("Migration complete.");
