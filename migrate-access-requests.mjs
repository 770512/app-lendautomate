import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);
try {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS \`access_requests\` (
      \`id\` int AUTO_INCREMENT NOT NULL,
      \`tenantId\` int NOT NULL,
      \`requesterId\` int NOT NULL,
      \`targetStage\` varchar(64) NOT NULL,
      \`message\` text,
      \`status\` enum('pending','approved','dismissed') NOT NULL DEFAULT 'pending',
      \`resolvedById\` int,
      \`resolvedAt\` timestamp NULL,
      \`createdAt\` timestamp NOT NULL DEFAULT (now()),
      CONSTRAINT \`access_requests_id\` PRIMARY KEY(\`id\`)
    )
  `);
  console.log("Created access_requests table");

  // Add foreign keys if they don't exist
  try {
    await conn.execute(`ALTER TABLE \`access_requests\` ADD CONSTRAINT \`access_requests_tenantId_tenants_id_fk\` FOREIGN KEY (\`tenantId\`) REFERENCES \`tenants\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
  } catch (e) { if (!e.message.includes("Duplicate")) throw e; }
  try {
    await conn.execute(`ALTER TABLE \`access_requests\` ADD CONSTRAINT \`access_requests_requesterId_users_id_fk\` FOREIGN KEY (\`requesterId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
  } catch (e) { if (!e.message.includes("Duplicate")) throw e; }
  try {
    await conn.execute(`ALTER TABLE \`access_requests\` ADD CONSTRAINT \`access_requests_resolvedById_users_id_fk\` FOREIGN KEY (\`resolvedById\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
  } catch (e) { if (!e.message.includes("Duplicate")) throw e; }
  try {
    await conn.execute(`CREATE INDEX \`idx_ar_tenantId_status\` ON \`access_requests\` (\`tenantId\`,\`status\`)`);
  } catch (e) { if (!e.message.includes("Duplicate")) throw e; }
  try {
    await conn.execute(`CREATE INDEX \`idx_ar_requesterId\` ON \`access_requests\` (\`requesterId\`)`);
  } catch (e) { if (!e.message.includes("Duplicate")) throw e; }

  console.log("Migration complete.");
} finally {
  await conn.end();
}
