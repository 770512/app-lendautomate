import mysql from 'mysql2/promise';

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
  // Alter tenants table to support AU/AUD
  await conn.execute("ALTER TABLE tenants MODIFY COLUMN country ENUM('US','CA','AU','GB','NZ') DEFAULT 'US'");
  await conn.execute("ALTER TABLE tenants MODIFY COLUMN currency ENUM('USD','CAD','AUD','GBP','NZD') DEFAULT 'USD'");
  
  // Promote users to super_admin
  await conn.execute('UPDATE users SET role = ? WHERE id IN (4, 30001)', ['super_admin']);
  console.log('Promoted users to super_admin');
  
  // Seed tenants
  await conn.execute(`INSERT INTO tenants (id, name, subdomain, status, country, currency) VALUES
    (1, 'Vivek Ghai Capital', 'vivekghai', 'active', 'AU', 'AUD'),
    (2, 'Meridian Private Lending', 'meridian', 'active', 'AU', 'AUD'),
    (3, 'Apex Bridge Finance', 'apexbridge', 'trial', 'AU', 'AUD'),
    (4, 'Summit Capital Group', 'summitcap', 'active', 'AU', 'AUD'),
    (5, 'Alpha Mortgage Solutions', 'alphamort', 'suspended', 'AU', 'AUD')
    ON DUPLICATE KEY UPDATE name=VALUES(name), status=VALUES(status)`);
  console.log('Seeded tenants');
  
  // Seed subscription plans
  await conn.execute(`INSERT INTO subscription_plans (name, code, monthlyPrice, annualPrice, maxUsers, maxLoans, maxFunds, maxStorageGb, features, isActive) VALUES
    ('Starter', 'starter', 299.00, 2990.00, 3, 25, 1, 5, '["Loan origination","Basic servicing","Email support","Standard reports"]', 1),
    ('Professional', 'professional', 799.00, 7990.00, 10, 100, 5, 25, '["All Starter features","Fund management","E-sign integration","Advanced analytics","Priority support","Automation workflows","API access"]', 1),
    ('Enterprise', 'enterprise', 1999.00, 19990.00, 50, 500, 20, 100, '["All Professional features","Unlimited workflows","White-label branding","Dedicated account manager","Custom integrations","SLA guarantee","Multi-tenant support"]', 1)
    ON DUPLICATE KEY UPDATE name=VALUES(name)`);
  console.log('Seeded subscription plans');
  
  // Get plan IDs
  const [plans] = await conn.execute('SELECT id, code FROM subscription_plans');
  const planMap = {};
  plans.forEach(p => planMap[p.code] = p.id);
  
  // Seed subscriptions with required timestamps
  const now = Date.now();
  const month = 30 * 24 * 3600 * 1000;
  const year = 365 * 24 * 3600 * 1000;
  const subs = [
    [1, planMap['enterprise'], 'active', 'monthly', now, now + month],
    [2, planMap['professional'], 'active', 'annual', now, now + year],
    [3, planMap['starter'], 'trialing', 'monthly', now, now + 14 * 24 * 3600 * 1000],
    [4, planMap['professional'], 'active', 'monthly', now, now + month],
  ];
  for (const [tid, pid, status, billing, start, end] of subs) {
    await conn.execute(
      'INSERT INTO tenant_subscriptions (tenantId, planId, status, billingCycle, currentPeriodStart, currentPeriodEnd) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)',
      [tid, pid, status, billing, new Date(start), new Date(end)]
    );
  }
  console.log('Seeded subscriptions');
  
  // Seed platform config
  const configs = [
    ['smtp_host', 'smtp.sendgrid.net', 'string', 'email', 'SMTP Host', 'Outbound email server hostname', 0],
    ['smtp_port', '587', 'number', 'email', 'SMTP Port', 'Outbound email server port', 0],
    ['smtp_api_key', 'SG.xxxx', 'string', 'email', 'SendGrid API Key', 'API key for SendGrid email delivery', 1],
    ['docusign_account_id', 'ds-account-001', 'string', 'integrations', 'DocuSign Account ID', 'DocuSign integration account identifier', 0],
    ['docusign_api_key', 'ds-key-xxxx', 'string', 'integrations', 'DocuSign API Key', 'DocuSign API key for e-sign', 1],
    ['max_file_upload_mb', '50', 'number', 'limits', 'Max File Upload (MB)', 'Maximum file upload size in megabytes', 0],
    ['session_timeout_minutes', '480', 'number', 'security', 'Session Timeout (min)', 'User session expiry in minutes', 0],
    ['enable_mfa', 'false', 'boolean', 'security', 'Enable MFA', 'Require multi-factor authentication for all users', 0],
    ['enable_syndication', 'true', 'boolean', 'features', 'Enable Syndication', 'Allow loan syndication between tenants', 0],
    ['platform_name', 'LendAutomate', 'string', 'general', 'Platform Name', 'Displayed platform brand name', 0],
  ];
  for (const [key, val, type, cat, label, desc, secret] of configs) {
    await conn.execute(
      'INSERT INTO platform_config (configKey, configValue, valueType, category, label, description, isSecret) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE configValue=VALUES(configValue)',
      [key, val, type, cat, label, desc, secret]
    );
  }
  console.log('Seeded platform config');
  
  // Seed job logs
  const jobs = [
    ['delinquency_check', 'scheduled', 'completed', now - 86400000, now - 86395000, 5000, 8],
    ['interest_accrual', 'scheduled', 'completed', now - 172800000, now - 172790000, 10000, 8],
    ['maturity_notice', 'scheduled', 'completed', now - 86400000, now - 86399000, 1000, 2],
    ['pending_deals_digest', 'scheduled', 'completed', now - 3600000, now - 3599500, 500, 9],
    ['delinquency_check', 'scheduled', 'failed', now - 259200000, null, null, null],
  ];
  for (const [name, type, status, start, end, dur, recs] of jobs) {
    await conn.execute(
      'INSERT INTO system_jobs_log (jobName, jobType, status, startedAt, completedAt, durationMs, recordsProcessed) VALUES (?,?,?,?,?,?,?)',
      [name, type, status, new Date(start), end ? new Date(end) : null, dur, recs]
    );
  }
  console.log('Seeded job logs');
  
  console.log('All super admin seed data complete!');
  await conn.end();
}

main().catch(e => { console.error(e.message); process.exit(1); });
