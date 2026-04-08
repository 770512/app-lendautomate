#!/usr/bin/env node

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function applyMigration() {
  try {
    console.log('🔄 Applying alerts tables migration...');
    
    // Read the migration SQL file
    const migrationPath = path.join(__dirname, '../drizzle/migrations/0096_create_alerts_tables.sql');
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    
    // Create a temporary SQL file for mysql execution
    const tempSqlFile = '/tmp/alerts_migration.sql';
    fs.writeFileSync(tempSqlFile, sql);
    
    // Extract database connection details from DATABASE_URL
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      throw new Error('DATABASE_URL environment variable not set');
    }
    
    const url = new URL(dbUrl);
    const host = url.hostname;
    const port = url.port || '4000';
    const user = url.username;
    const password = url.password;
    const database = url.pathname.slice(1).split('?')[0];
    
    console.log(`📍 Connecting to ${host}:${port}/${database}`);
    
    // Execute the migration using mysql command
    const command = `mysql -h "${host}" -P "${port}" -u "${user}" -p"${password}" "${database}" < "${tempSqlFile}"`;
    
    const { stdout, stderr } = await execAsync(command);
    
    if (stderr && !stderr.includes('Warning')) {
      console.error('❌ Migration failed:', stderr);
      process.exit(1);
    }
    
    console.log('✅ Migration completed successfully!');
    console.log('📊 Created tables: alerts, alert_preferences, alert_history, alert_templates');
    
    // Clean up temp file
    fs.unlinkSync(tempSqlFile);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

applyMigration();
