import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS \`filter_presets\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`tenantId\` int NOT NULL,
    \`userId\` int NOT NULL,
    \`page\` varchar(64) NOT NULL,
    \`name\` varchar(128) NOT NULL,
    \`filters\` text NOT NULL,
    \`createdAt\` timestamp NOT NULL DEFAULT (now()),
    CONSTRAINT \`filter_presets_id\` PRIMARY KEY(\`id\`),
    CONSTRAINT \`filter_presets_tenantId_fk\` FOREIGN KEY (\`tenantId\`) REFERENCES \`tenants\`(\`id\`),
    CONSTRAINT \`filter_presets_userId_fk\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`)
  )
`);

await conn.execute(`
  CREATE INDEX IF NOT EXISTS \`idx_fp_tenantId_userId_page\` ON \`filter_presets\` (\`tenantId\`, \`userId\`, \`page\`)
`);

console.log("✅ filter_presets table created");
await conn.end();
