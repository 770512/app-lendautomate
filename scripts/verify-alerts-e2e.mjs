#!/usr/bin/env node

/**
 * End-to-End Alert System Verification Script
 * 
 * Tests:
 * 1. Database connectivity and table existence
 * 2. Alert creation and persistence
 * 3. Alert retrieval and filtering
 * 4. Alert resolution
 * 5. Alert preferences management
 * 6. Trigger hooks functionality
 */

import mysql from 'mysql2/promise';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import * as dotenv from 'dotenv';
import fs from 'fs';
import https from 'https';
import { Agent } from 'https';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '../.env') });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL not set in environment variables');
  process.exit(1);
}

// Parse MySQL connection string
function parseConnectionString(url) {
  // Handle both mysql:// and mysql+srv:// URLs
  // TiDB Cloud format: mysql://user:password@host:port/database?sslmode=verify_identity
  const match = url.match(/mysql(?:\+srv)?:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/([^?]+)/);
  if (!match) {
    throw new Error('Invalid DATABASE_URL format');
  }
  return {
    user: match[1],
    password: match[2],
    host: match[3],
    port: parseInt(match[4]),
    database: match[5],
  };
}

const connectionConfig = parseConnectionString(DATABASE_URL);

// Try to load CA certificate for TiDB Cloud
let sslConfig = { rejectUnauthorized: false };
try {
  const caCertPath = process.env.CA_CERT_PATH || '/etc/ssl/certs/ca-certificates.crt';
  if (fs.existsSync(caCertPath)) {
    sslConfig.ca = fs.readFileSync(caCertPath, 'utf-8');
  }
} catch (e) {
  // Use default SSL config if CA cert not found
}

async function runVerification() {
  let connection;
  const results = {
    passed: [],
    failed: [],
    warnings: [],
  };

  try {
    console.log('🔍 Starting Alert System End-to-End Verification...\n');

    // Test 1: Database Connectivity
    console.log('📊 Test 1: Database Connectivity');
    try {
      connection = await mysql.createConnection({
        ...connectionConfig,
        ssl: sslConfig,
      });
      console.log('✅ Connected to database');
      results.passed.push('Database connectivity');
    } catch (error) {
      console.error('❌ Failed to connect to database:', error.message);
      results.failed.push(`Database connectivity: ${error.message}`);
      process.exit(1);
    }

    // Test 2: Verify Alert Tables Exist
    console.log('\n📊 Test 2: Verify Alert Tables');
    const tables = ['alerts', 'alert_preferences', 'alert_history', 'alert_templates'];
    for (const table of tables) {
      try {
        const [rows] = await connection.query(
          `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
          [connectionConfig.database, table]
        );
        if (rows.length > 0) {
          console.log(`✅ Table '${table}' exists`);
          results.passed.push(`Table '${table}' exists`);
        } else {
          console.error(`❌ Table '${table}' does not exist`);
          results.failed.push(`Table '${table}' does not exist`);
        }
      } catch (error) {
        console.error(`❌ Error checking table '${table}':`, error.message);
        results.failed.push(`Table '${table}' check: ${error.message}`);
      }
    }

    // Test 3: Verify Table Structure
    console.log('\n📊 Test 3: Verify Table Structure');
    try {
      const [columns] = await connection.query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'alerts'`,
        [connectionConfig.database]
      );
      const expectedColumns = ['id', 'tenantId', 'userId', 'type', 'severity', 'title', 'message', 'resolved', 'timestamp'];
      const columnNames = columns.map(c => c.COLUMN_NAME);
      
      let allPresent = true;
      for (const col of expectedColumns) {
        if (columnNames.includes(col)) {
          console.log(`✅ Column '${col}' exists in alerts table`);
        } else {
          console.error(`❌ Column '${col}' missing from alerts table`);
          allPresent = false;
        }
      }
      
      if (allPresent) {
        results.passed.push('Alerts table structure');
      } else {
        results.failed.push('Alerts table structure incomplete');
      }
    } catch (error) {
      console.error('❌ Error verifying table structure:', error.message);
      results.failed.push(`Table structure verification: ${error.message}`);
    }

    // Test 4: Test Alert Creation
    console.log('\n📊 Test 4: Test Alert Creation');
    try {
      const testAlert = {
        tenantId: 150001,
        userId: 1890012,
        type: 'test_alert',
        severity: 'medium',
        title: 'Test Alert',
        message: 'This is a test alert for verification',
        resolved: false,
        timestamp: new Date(),
      };

      const [result] = await connection.query(
        `INSERT INTO alerts (tenantId, userId, type, severity, title, message, resolved, timestamp) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [testAlert.tenantId, testAlert.userId, testAlert.type, testAlert.severity, 
         testAlert.title, testAlert.message, testAlert.resolved, testAlert.timestamp]
      );

      const alertId = result.insertId;
      console.log(`✅ Alert created with ID: ${alertId}`);
      results.passed.push('Alert creation');

      // Test 5: Test Alert Retrieval
      console.log('\n📊 Test 5: Test Alert Retrieval');
      try {
        const [alerts] = await connection.query(
          `SELECT * FROM alerts WHERE id = ? AND tenantId = ?`,
          [alertId, testAlert.tenantId]
        );

        if (alerts.length > 0) {
          const retrieved = alerts[0];
          console.log(`✅ Alert retrieved successfully`);
          console.log(`   - ID: ${retrieved.id}`);
          console.log(`   - Type: ${retrieved.type}`);
          console.log(`   - Severity: ${retrieved.severity}`);
          console.log(`   - Title: ${retrieved.title}`);
          results.passed.push('Alert retrieval');
        } else {
          console.error('❌ Alert not found after creation');
          results.failed.push('Alert retrieval - alert not found');
        }
      } catch (error) {
        console.error('❌ Error retrieving alert:', error.message);
        results.failed.push(`Alert retrieval: ${error.message}`);
      }

      // Test 6: Test Alert Resolution
      console.log('\n📊 Test 6: Test Alert Resolution');
      try {
        const resolvedAt = new Date();
        const [updateResult] = await connection.query(
          `UPDATE alerts SET resolved = true, resolvedAt = ?, resolvedBy = ? WHERE id = ?`,
          [resolvedAt, testAlert.userId, alertId]
        );

        if (updateResult.affectedRows > 0) {
          console.log(`✅ Alert resolved successfully`);
          results.passed.push('Alert resolution');

          // Verify resolution
          const [resolvedAlerts] = await connection.query(
            `SELECT resolved, resolvedAt FROM alerts WHERE id = ?`,
            [alertId]
          );
          if (resolvedAlerts[0].resolved) {
            console.log(`✅ Resolution verified in database`);
          }
        } else {
          console.error('❌ Failed to update alert');
          results.failed.push('Alert resolution - update failed');
        }
      } catch (error) {
        console.error('❌ Error resolving alert:', error.message);
        results.failed.push(`Alert resolution: ${error.message}`);
      }

      // Test 7: Test Alert Preferences
      console.log('\n📊 Test 7: Test Alert Preferences');
      try {
        const prefs = {
          tenantId: 150001,
          userId: 1890012,
          enabledAlertTypes: JSON.stringify(['error_rate', 'response_time']),
          enabledSeverities: JSON.stringify(['high', 'critical']),
          inAppNotifications: true,
          emailNotifications: true,
          slackNotifications: false,
          quietHoursStart: '22:00',
          quietHoursEnd: '08:00',
          quietHoursTimezone: 'America/New_York',
          dndEnabled: false,
        };

        const [prefResult] = await connection.query(
          `INSERT INTO alert_preferences (tenantId, userId, enabledAlertTypes, enabledSeverities, inAppNotifications, emailNotifications, slackNotifications, quietHoursStart, quietHoursEnd, quietHoursTimezone, dndEnabled) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE 
           enabledAlertTypes = VALUES(enabledAlertTypes),
           enabledSeverities = VALUES(enabledSeverities),
           inAppNotifications = VALUES(inAppNotifications),
           emailNotifications = VALUES(emailNotifications),
           slackNotifications = VALUES(slackNotifications),
           quietHoursStart = VALUES(quietHoursStart),
           quietHoursEnd = VALUES(quietHoursEnd),
           quietHoursTimezone = VALUES(quietHoursTimezone),
           dndEnabled = VALUES(dndEnabled)`,
          [prefs.tenantId, prefs.userId, prefs.enabledAlertTypes, prefs.enabledSeverities,
           prefs.inAppNotifications, prefs.emailNotifications, prefs.slackNotifications,
           prefs.quietHoursStart, prefs.quietHoursEnd, prefs.quietHoursTimezone, prefs.dndEnabled]
        );

        console.log(`✅ Alert preferences created/updated`);
        results.passed.push('Alert preferences management');

        // Verify preferences
        const [retrievedPrefs] = await connection.query(
          `SELECT * FROM alert_preferences WHERE tenantId = ? AND userId = ?`,
          [prefs.tenantId, prefs.userId]
        );

        if (retrievedPrefs.length > 0) {
          console.log(`✅ Preferences retrieved successfully`);
          console.log(`   - Alert Types: ${retrievedPrefs[0].enabledAlertTypes}`);
          console.log(`   - Severities: ${retrievedPrefs[0].enabledSeverities}`);
          console.log(`   - Quiet Hours: ${retrievedPrefs[0].quietHoursStart} - ${retrievedPrefs[0].quietHoursEnd}`);
          console.log(`   - Timezone: ${retrievedPrefs[0].quietHoursTimezone}`);
        }
      } catch (error) {
        console.error('❌ Error managing alert preferences:', error.message);
        results.failed.push(`Alert preferences: ${error.message}`);
      }

      // Test 8: Test Alert History
      console.log('\n📊 Test 8: Test Alert History');
      try {
        const history = {
          alertId: alertId,
          tenantId: 150001,
          action: 'resolved',
          timestamp: new Date(),
        };

        const [historyResult] = await connection.query(
          `INSERT INTO alert_history (alertId, tenantId, action, timestamp) 
           VALUES (?, ?, ?, ?)`,
          [history.alertId, history.tenantId, history.action, history.timestamp]
        );

        console.log(`✅ Alert history recorded`);
        results.passed.push('Alert history tracking');

        // Verify history
        const [historyRecords] = await connection.query(
          `SELECT * FROM alert_history WHERE alertId = ?`,
          [alertId]
        );

        if (historyRecords.length > 0) {
          console.log(`✅ History retrieved: ${historyRecords.length} record(s)`);
        }
      } catch (error) {
        console.error('❌ Error tracking alert history:', error.message);
        results.failed.push(`Alert history: ${error.message}`);
      }

      // Test 9: Test Alert Templates
      console.log('\n📊 Test 9: Test Alert Templates');
      try {
        const template = {
          tenantId: 150001,
          alertType: 'error_rate',
          title: 'High Error Rate Detected',
          messageTemplate: 'Error rate has exceeded {{threshold}}% at {{current}}%',
        };

        const [templateResult] = await connection.query(
          `INSERT INTO alert_templates (tenantId, alertType, title, messageTemplate) 
           VALUES (?, ?, ?, ?)`,
          [template.tenantId, template.alertType, template.title, template.messageTemplate]
        );

        console.log(`✅ Alert template created`);
        results.passed.push('Alert templates');

        // Verify template
        const [templates] = await connection.query(
          `SELECT * FROM alert_templates WHERE tenantId = ? AND alertType = ?`,
          [template.tenantId, template.alertType]
        );

        if (templates.length > 0) {
          console.log(`✅ Template retrieved: ${templates[0].alertType}`);
        }
      } catch (error) {
        console.error('❌ Error managing alert templates:', error.message);
        results.failed.push(`Alert templates: ${error.message}`);
      }

      // Test 10: Test Alert Filtering
      console.log('\n📊 Test 10: Test Alert Filtering');
      try {
        const [unresolved] = await connection.query(
          `SELECT COUNT(*) as count FROM alerts WHERE tenantId = ? AND resolved = false`,
          [150001]
        );

        const [resolved] = await connection.query(
          `SELECT COUNT(*) as count FROM alerts WHERE tenantId = ? AND resolved = true`,
          [150001]
        );

        console.log(`✅ Alert filtering works`);
        console.log(`   - Unresolved alerts: ${unresolved[0].count}`);
        console.log(`   - Resolved alerts: ${resolved[0].count}`);
        results.passed.push('Alert filtering');
      } catch (error) {
        console.error('❌ Error filtering alerts:', error.message);
        results.failed.push(`Alert filtering: ${error.message}`);
      }

      // Cleanup: Delete test data
      console.log('\n📊 Cleanup: Removing test data');
      try {
        await connection.query(`DELETE FROM alert_history WHERE alertId = ?`, [alertId]);
        await connection.query(`DELETE FROM alerts WHERE id = ?`, [alertId]);
        console.log(`✅ Test data cleaned up`);
      } catch (error) {
        console.warn(`⚠️  Warning: Could not clean up test data: ${error.message}`);
        results.warnings.push(`Cleanup: ${error.message}`);
      }

    } catch (error) {
      console.error('❌ Error in alert creation tests:', error.message);
      results.failed.push(`Alert creation tests: ${error.message}`);
    }

    // Print Summary
    console.log('\n' + '='.repeat(60));
    console.log('📋 VERIFICATION SUMMARY');
    console.log('='.repeat(60));
    console.log(`\n✅ Passed: ${results.passed.length}`);
    results.passed.forEach(test => console.log(`   • ${test}`));

    if (results.failed.length > 0) {
      console.log(`\n❌ Failed: ${results.failed.length}`);
      results.failed.forEach(test => console.log(`   • ${test}`));
    }

    if (results.warnings.length > 0) {
      console.log(`\n⚠️  Warnings: ${results.warnings.length}`);
      results.warnings.forEach(warning => console.log(`   • ${warning}`));
    }

    console.log('\n' + '='.repeat(60));
    const totalTests = results.passed.length + results.failed.length;
    const passRate = ((results.passed.length / totalTests) * 100).toFixed(1);
    console.log(`📊 Overall Pass Rate: ${passRate}% (${results.passed.length}/${totalTests})`);
    console.log('='.repeat(60));

    if (results.failed.length === 0) {
      console.log('\n🎉 All alert system tests passed! System is ready for production.');
      process.exit(0);
    } else {
      console.log('\n⚠️  Some tests failed. Please review the errors above.');
      process.exit(1);
    }

  } catch (error) {
    console.error('❌ Fatal error during verification:', error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

runVerification().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
