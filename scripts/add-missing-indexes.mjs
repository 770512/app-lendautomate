#!/usr/bin/env node
/**
 * add-missing-indexes.mjs
 * Applies all missing performance indexes identified by db-index-audit.mjs
 * Safe to re-run — uses IF NOT EXISTS equivalent (checks before adding).
 */

import mysql from "mysql2/promise";

const INDEXES = [
  ["deals", "tenant_id"],
  ["deals", "status"],
  ["deals", "assigned_to"],
  ["loans", "tenant_id"],
  ["loans", "status"],
  ["loans", "borrower_id"],
  ["leads", "tenant_id"],
  ["leads", "status"],
  ["leads", "assigned_to"],
  ["investors", "tenant_id"],
  ["investors", "email"],
  ["investors", "status"],
  ["investor_subscriptions", "investor_id"],
  ["investor_subscriptions", "fund_id"],
  ["investor_subscriptions", "tenant_id"],
  ["investor_statement_history", "investor_id"],
  ["investor_statement_history", "tenant_id"],
  ["distributions", "tenant_id"],
  ["distribution_allocations", "investor_id"],
  ["distribution_allocations", "distribution_id"],
  ["capital_calls", "tenant_id"],
  ["capital_call_responses", "investor_id"],
  ["funds", "tenant_id"],
  ["fund_loans", "fund_id"],
  ["fund_loans", "loan_id"],
  ["audit_log", "tenant_id"],
  ["audit_log", "user_id"],
  ["audit_log", "created_at"],
  ["brokers", "tenant_id"],
  ["broker_deal_submissions", "broker_id"],
  ["broker_deal_submissions", "tenant_id"],
  ["e_sign_envelopes", "tenant_id"],
  ["e_sign_envelopes", "deal_id"],
  ["e_sign_envelopes", "status"],
  ["lender_notifications", "user_id"],
  ["lender_notifications", "is_read"],
  ["investor_notifications", "investor_id"],
  ["collection_cases", "tenant_id"],
  ["collection_cases", "loan_id"],
  ["kyc_verifications", "investor_id"],
  ["kyc_verifications", "tenant_id"],
  ["webhook_events", "tenant_id"],
  ["webhook_events", "created_at"],
  ["bulk_statement_jobs", "tenant_id"],
  ["bulk_statement_jobs", "status"],
];

async function run() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);

  // Get existing indexes
  const [rows] = await conn.execute(`
    SELECT TABLE_NAME, COLUMN_NAME
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
  `);
  const existing = new Set(rows.map((r) => `${r.TABLE_NAME}:${r.COLUMN_NAME}`));

  let added = 0;
  let skipped = 0;
  let failed = 0;

  for (const [table, col] of INDEXES) {
    const key = `${table}:${col}`;
    if (existing.has(key)) {
      skipped++;
      continue;
    }
    const idxName = `idx_${table}_${col}`.replace(/-/g, "_").slice(0, 64);
    try {
      await conn.execute(
        `ALTER TABLE \`${table}\` ADD INDEX \`${idxName}\` (\`${col}\`)`
      );
      console.log(`✅ Added: ${idxName}`);
      added++;
    } catch (e) {
      console.error(`❌ Failed: ${idxName} — ${e.message}`);
      failed++;
    }
  }

  await conn.end();
  console.log(`\nDone: ${added} added, ${skipped} already existed, ${failed} failed`);
}

run().catch(console.error);
