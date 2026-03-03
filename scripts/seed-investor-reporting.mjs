#!/usr/bin/env node

/**
 * Seed Script: Investor Reporting Test Data
 * 
 * Generates sample investor statements, distributions, and capital calls
 * for testing the investor reporting feature.
 * 
 * Usage: node scripts/seed-investor-reporting.mjs
 */

import mysql from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('ERROR: DATABASE_URL environment variable is not set');
  process.exit(1);
}

// Parse MySQL connection string
const parseConnectionString = (url) => {
  const regex = /mysql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/;
  const match = url.match(regex);
  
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
};

const config = parseConnectionString(DATABASE_URL);

async function seedInvestorReporting() {
  let connection;

  try {
    console.log('🌱 Starting investor reporting seed...\n');

    // Create connection with SSL for TiDB Cloud
    const connectionConfig = {
      ...config,
      ssl: {},
      enableKeepAlive: true,
    };
    connection = await mysql.createConnection(connectionConfig);
    console.log('✅ Connected to database\n');

    // Get sample data from existing tables
    const [tenants] = await connection.query('SELECT id FROM tenants LIMIT 1');
    const [funds] = await connection.query('SELECT id FROM funds LIMIT 2');
    const [investors] = await connection.query('SELECT id FROM investors LIMIT 5');

    if (tenants.length === 0 || funds.length === 0 || investors.length === 0) {
      console.error('❌ Error: Need at least 1 tenant, 2 funds, and 5 investors in database');
      process.exit(1);
    }

    const tenantId = tenants[0].id;
    const fundIds = funds.map((f) => f.id);
    const investorIds = investors.map((i) => i.id);

    console.log(`📊 Using tenant: ${tenantId}`);
    console.log(`💰 Using funds: ${fundIds.join(', ')}`);
    console.log(`👥 Using investors: ${investorIds.join(', ')}\n`);

    // Generate sample statements
    console.log('📝 Generating sample investor statements...');
    const statementDate = new Date('2026-02-28');
    const statementPeriodStart = new Date('2026-02-01');
    const statementPeriodEnd = new Date('2026-02-28');

    const statements = [];
    for (const fundId of fundIds) {
      for (const investorId of investorIds) {
        const statementId = uuidv4();
        const capitalContributed = Math.floor(Math.random() * 500000) + 100000;
        const capitalDistributed = Math.floor(capitalContributed * (Math.random() * 0.3));
        const currentNAV = capitalContributed - capitalDistributed + Math.floor(Math.random() * 50000);
        const totalReturn = ((currentNAV - capitalContributed) / capitalContributed) * 100;

        statements.push({
          id: statementId,
          tenantId,
          fundId,
          investorId,
          statementDate,
          statementPeriodStart,
          statementPeriodEnd,
          capitalContributed,
          capitalDistributed,
          currentNAV,
          totalReturn: totalReturn.toFixed(2),
          irr: (totalReturn * 0.8).toFixed(2),
          distributionAmount: Math.floor(Math.random() * 10000),
          distributionDate: new Date('2026-02-28'),
          distributionType: ['income', 'return_of_capital', 'special'][Math.floor(Math.random() * 3)],
          capitalCallAmount: Math.floor(Math.random() * 50000),
          capitalCallDueDate: new Date('2026-03-31'),
          capitalCallStatus: ['pending', 'paid', 'overdue'][Math.floor(Math.random() * 3)],
          taxableIncome: Math.floor(Math.random() * 20000),
          capitalGains: Math.floor(Math.random() * 30000),
          capitalLosses: Math.floor(Math.random() * 5000),
          generatedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }

    // Insert statements
    for (const stmt of statements) {
      await connection.query(
        `INSERT INTO investor_statements (
          id, tenantId, fundId, investorId, statementDate, statementPeriodStart, statementPeriodEnd,
          capitalContributed, capitalDistributed, currentNAV, totalReturn, irr,
          distributionAmount, distributionDate, distributionType,
          capitalCallAmount, capitalCallDueDate, capitalCallStatus,
          taxableIncome, capitalGains, capitalLosses, generatedAt, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          stmt.id,
          stmt.tenantId,
          stmt.fundId,
          stmt.investorId,
          stmt.statementDate,
          stmt.statementPeriodStart,
          stmt.statementPeriodEnd,
          stmt.capitalContributed,
          stmt.capitalDistributed,
          stmt.currentNAV,
          stmt.totalReturn,
          stmt.irr,
          stmt.distributionAmount,
          stmt.distributionDate,
          stmt.distributionType,
          stmt.capitalCallAmount,
          stmt.capitalCallDueDate,
          stmt.capitalCallStatus,
          stmt.taxableIncome,
          stmt.capitalGains,
          stmt.capitalLosses,
          stmt.generatedAt,
          stmt.createdAt,
          stmt.updatedAt,
        ]
      );
    }

    console.log(`✅ Created ${statements.length} investor statements\n`);

    // Generate fund performance metrics
    console.log('📈 Generating fund performance metrics...');
    const metrics = [];
    for (const fundId of fundIds) {
      const metricId = uuidv4();
      const totalCapitalContributed = Math.floor(Math.random() * 5000000) + 1000000;
      const totalCapitalDistributed = Math.floor(totalCapitalContributed * (Math.random() * 0.2));

      metrics.push({
        id: metricId,
        tenantId,
        fundId,
        asOfDate: new Date('2026-02-28'),
        totalCapitalContributed,
        totalCapitalDistributed,
        currentNAV: totalCapitalContributed - totalCapitalDistributed + Math.floor(Math.random() * 500000),
        totalReturn: ((Math.random() * 30) - 5).toFixed(2),
        irr: ((Math.random() * 25) - 2).toFixed(2),
        loansOriginated: Math.floor(Math.random() * 100) + 20,
        loansActive: Math.floor(Math.random() * 50) + 10,
        loansMatured: Math.floor(Math.random() * 30) + 5,
        loansDefaulted: Math.floor(Math.random() * 5),
        totalLoansOutstanding: Math.floor(Math.random() * 3000000) + 500000,
        totalInterestEarned: Math.floor(Math.random() * 500000) + 100000,
        totalFeesEarned: Math.floor(Math.random() * 100000) + 20000,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Insert metrics
    for (const metric of metrics) {
      await connection.query(
        `INSERT INTO fund_performance_metrics (
          id, tenantId, fundId, asOfDate, totalCapitalContributed, totalCapitalDistributed,
          currentNAV, totalReturn, irr, loansOriginated, loansActive, loansMatured, loansDefaulted,
          totalLoansOutstanding, totalInterestEarned, totalFeesEarned, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          metric.id,
          metric.tenantId,
          metric.fundId,
          metric.asOfDate,
          metric.totalCapitalContributed,
          metric.totalCapitalDistributed,
          metric.currentNAV,
          metric.totalReturn,
          metric.irr,
          metric.loansOriginated,
          metric.loansActive,
          metric.loansMatured,
          metric.loansDefaulted,
          metric.totalLoansOutstanding,
          metric.totalInterestEarned,
          metric.totalFeesEarned,
          metric.createdAt,
          metric.updatedAt,
        ]
      );
    }

    console.log(`✅ Created ${metrics.length} fund performance metrics\n`);

    // Generate statement schedules
    console.log('⏰ Generating statement schedules...');
    const schedules = [];
    for (const fundId of fundIds) {
      const scheduleId = uuidv4();
      const nextScheduledAt = new Date();
      nextScheduledAt.setMonth(nextScheduledAt.getMonth() + 1);

      schedules.push({
        id: scheduleId,
        tenantId,
        fundId,
        frequency: 'monthly',
        dayOfMonth: 28,
        isActive: true,
        nextScheduledAt,
        createdBy: tenantId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Insert schedules
    for (const schedule of schedules) {
      await connection.query(
        `INSERT INTO statement_schedules (
          id, tenantId, fundId, frequency, dayOfMonth, isActive, nextScheduledAt, createdBy, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          schedule.id,
          schedule.tenantId,
          schedule.fundId,
          schedule.frequency,
          schedule.dayOfMonth,
          schedule.isActive ? 1 : 0,
          schedule.nextScheduledAt,
          schedule.createdBy,
          schedule.createdAt,
          schedule.updatedAt,
        ]
      );
    }

    console.log(`✅ Created ${schedules.length} statement schedules\n`);

    // Generate distributions
    console.log('💸 Generating distributions...');
    const distributions = [];
    for (const stmt of statements.slice(0, 5)) {
      const distributionId = uuidv4();
      distributions.push({
        id: distributionId,
        statementId: stmt.id,
        fundId: stmt.fundId,
        investorId: stmt.investorId,
        distributionDate: new Date('2026-02-28'),
        distributionType: 'income',
        distributionAmount: Math.floor(Math.random() * 50000) + 10000,
        paymentMethod: ['ach', 'wire', 'check'][Math.floor(Math.random() * 3)],
        paymentStatus: ['pending', 'sent', 'received'][Math.floor(Math.random() * 3)],
        paymentDate: new Date('2026-02-28'),
        createdAt: new Date(),
      });
    }

    // Insert distributions
    for (const dist of distributions) {
      await connection.query(
        `INSERT INTO statement_distributions (
          id, statementId, fundId, investorId, distributionDate, distributionType,
          distributionAmount, paymentMethod, paymentStatus, paymentDate, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          dist.id,
          dist.statementId,
          dist.fundId,
          dist.investorId,
          dist.distributionDate,
          dist.distributionType,
          dist.distributionAmount,
          dist.paymentMethod,
          dist.paymentStatus,
          dist.paymentDate,
          dist.createdAt,
        ]
      );
    }

    console.log(`✅ Created ${distributions.length} distributions\n`);

    // Generate capital calls
    console.log('📞 Generating capital calls...');
    const capitalCalls = [];
    for (const stmt of statements.slice(0, 5)) {
      const capitalCallId = uuidv4();
      capitalCalls.push({
        id: capitalCallId,
        statementId: stmt.id,
        fundId: stmt.fundId,
        investorId: stmt.investorId,
        capitalCallDate: new Date('2026-02-01'),
        capitalCallAmount: Math.floor(Math.random() * 100000) + 50000,
        dueDate: new Date('2026-03-31'),
        paymentStatus: ['pending', 'paid', 'overdue'][Math.floor(Math.random() * 3)],
        amountPaid: Math.floor(Math.random() * 100000),
        paymentDate: new Date('2026-02-28'),
        createdAt: new Date(),
      });
    }

    // Insert capital calls
    for (const cc of capitalCalls) {
      await connection.query(
        `INSERT INTO statement_capital_calls (
          id, statementId, fundId, investorId, capitalCallDate, capitalCallAmount,
          dueDate, paymentStatus, amountPaid, paymentDate, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cc.id,
          cc.statementId,
          cc.fundId,
          cc.investorId,
          cc.capitalCallDate,
          cc.capitalCallAmount,
          cc.dueDate,
          cc.paymentStatus,
          cc.amountPaid,
          cc.paymentDate,
          cc.createdAt,
        ]
      );
    }

    console.log(`✅ Created ${capitalCalls.length} capital calls\n`);

    console.log('🎉 Seed completed successfully!\n');
    console.log('📊 Summary:');
    console.log(`   - Investor Statements: ${statements.length}`);
    console.log(`   - Fund Performance Metrics: ${metrics.length}`);
    console.log(`   - Statement Schedules: ${schedules.length}`);
    console.log(`   - Distributions: ${distributions.length}`);
    console.log(`   - Capital Calls: ${capitalCalls.length}`);
    console.log('');

  } catch (error) {
    console.error('❌ Error during seeding:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run the seed script
seedInvestorReporting();
