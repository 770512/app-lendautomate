import { createConnection } from 'mysql2/promise';

const conn = await createConnection(process.env.DATABASE_URL);

// Check platform_config email settings
const [rows] = await conn.query(
  "SELECT configKey, configValue FROM platform_config WHERE category = 'email' ORDER BY configKey"
);
console.log('\n=== Email Config in platform_config ===');
for (const row of rows) {
  const val = row.configKey.includes('key') || row.configKey.includes('password')
    ? (row.configValue ? row.configValue.substring(0, 10) + '***' : '(empty)')
    : (row.configValue || '(empty)');
  console.log(`  ${row.configKey}: ${val}`);
}

// Check RESEND_API_KEY env var
console.log('\n=== Environment Variables ===');
console.log('  RESEND_API_KEY set:', !!process.env.RESEND_API_KEY, '| length:', (process.env.RESEND_API_KEY || '').length);

await conn.end();
