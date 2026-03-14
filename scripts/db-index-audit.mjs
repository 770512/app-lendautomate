#!/usr/bin/env node
/**
 * db-index-audit.mjs
 * Queries the live DB for all existing indexes, then cross-references
 * against a list of "hot columns" that should always be indexed.
 * Outputs missing indexes as ready-to-run SQL.
 */

import mysql from "mysql2/promise";

const HOT_COLUMNS = [
  // Pattern: [table, column, reason]
  // Core tenant-scoped queries
  ["deals", "tenant_id", "All deal queries are tenant-scoped"],
  ["deals", "status", "Deal pipeline filtering"],
  ["deals", "assigned_to", "LO workload queries"],
  ["loans", "tenant_id", "All loan queries are tenant-scoped"],
  ["loans", "status", "Loan status filtering"],
  ["loans", "borrower_id", "Borrower loan lookup"],
  ["leads", "tenant_id", "All lead queries are tenant-scoped"],
  ["leads", "status", "Lead pipeline filtering"],
  ["leads", "assigned_to", "LO assignment queries"],
  // Investor portal
  ["investors", "tenant_id", "Investor portal queries"],
  ["investors", "email", "Investor login lookup"],
  ["investors", "status", "Active investor filtering"],
  ["investor_subscriptions", "investor_id", "Investor portfolio queries"],
  ["investor_subscriptions", "fund_id", "Fund subscription queries"],
  ["investor_subscriptions", "tenant_id", "Tenant-scoped subscription queries"],
  ["investor_statement_history", "investor_id", "Statement history lookup"],
  ["investor_statement_history", "tenant_id", "Tenant-scoped statement queries"],
  ["distributions", "tenant_id", "Distribution queries"],
  ["distribution_allocations", "investor_id", "Investor allocation lookup"],
  ["distribution_allocations", "distribution_id", "Distribution join"],
  ["capital_calls", "tenant_id", "Capital call queries"],
  ["capital_call_responses", "investor_id", "Investor capital call responses"],
  // Funds
  ["funds", "tenant_id", "Fund queries are tenant-scoped"],
  ["fund_loans", "fund_id", "Fund loan queries"],
  ["fund_loans", "loan_id", "Loan fund membership"],
  // Audit & logs
  ["audit_log", "tenant_id", "Audit trail queries"],
  ["audit_log", "user_id", "User activity queries"],
  ["audit_log", "created_at", "Date-range audit queries"],
  // Broker portal
  ["brokers", "tenant_id", "Broker queries"],
  ["broker_deal_submissions", "broker_id", "Broker submission history"],
  ["broker_deal_submissions", "tenant_id", "Tenant-scoped submissions"],
  // E-sign
  ["e_sign_envelopes", "tenant_id", "E-sign queue queries"],
  ["e_sign_envelopes", "deal_id", "Deal e-sign lookup"],
  ["e_sign_envelopes", "status", "E-sign status filtering"],
  // Notifications
  ["lender_notifications", "user_id", "User notification queries"],
  ["lender_notifications", "is_read", "Unread notification count"],
  ["investor_notifications", "investor_id", "Investor notification queries"],
  // Collections
  ["collection_cases", "tenant_id", "Collection case queries"],
  ["collection_cases", "loan_id", "Loan collection lookup"],
  ["collection_cases", "status", "Collection status filtering"],
  // KYC
  ["kyc_verifications", "investor_id", "KYC status lookup"],
  ["kyc_verifications", "tenant_id", "Tenant KYC queries"],
  // Webhooks
  ["webhook_events", "tenant_id", "Webhook event queries"],
  ["webhook_events", "created_at", "Webhook purge by date"],
  // Bulk jobs
  ["bulk_statement_jobs", "tenant_id", "Bulk job queries"],
  ["bulk_statement_jobs", "status", "Job status polling"],
];

async function run() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);

  // Fetch all existing indexes
  const [rows] = await conn.execute(`
    SELECT TABLE_NAME, COLUMN_NAME, INDEX_NAME
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
    ORDER BY TABLE_NAME, INDEX_NAME
  `);

  // Build a set of "table:column" pairs that are already indexed
  const indexed = new Set();
  for (const r of rows) {
    indexed.add(`${r.TABLE_NAME}:${r.COLUMN_NAME}`);
  }

  // Find missing indexes
  const missing = [];
  for (const [table, col, reason] of HOT_COLUMNS) {
    const key = `${table}:${col}`;
    if (!indexed.has(key)) {
      missing.push({ table, col, reason });
    }
  }

  console.log(`\n📊 DB Index Audit`);
  console.log(`   Total hot columns checked: ${HOT_COLUMNS.length}`);
  console.log(`   Already indexed: ${HOT_COLUMNS.length - missing.length}`);
  console.log(`   Missing indexes: ${missing.length}\n`);

  if (missing.length === 0) {
    console.log("✅ All hot columns are indexed.\n");
  } else {
    console.log("❌ Missing indexes — run this SQL to add them:\n");
    console.log("-- ================================================");
    console.log("-- Missing index migrations");
    console.log("-- ================================================\n");
    for (const { table, col, reason } of missing) {
      const idxName = `idx_${table}_${col}`.replace(/-/g, "_").slice(0, 64);
      console.log(`-- ${reason}`);
      console.log(
        `ALTER TABLE \`${table}\` ADD INDEX \`${idxName}\` (\`${col}\`);`
      );
      console.log();
    }
  }

  await conn.end();
  return missing;
}

run().catch(console.error);
