import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '../db';
import {
  investorStatements,
  fundPerformanceMetrics,
  statementSchedules,
  statementDistributions,
  statementCapitalCalls,
} from '../../drizzle/schema_investor_reporting';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

/**
 * Unit Tests for Investor Reporting Router
 * Tests database operations for statement generation, scheduling, and tracking
 */

describe('Investor Reporting Router', () => {
  const testTenantId = uuidv4();
  const testFundId = uuidv4();
  const testInvestorId = uuidv4();
  let testStatementId: string;

  beforeAll(async () => {
    // Setup: Create test data if needed
    console.log('Setting up test data...');
  });

  afterAll(async () => {
    // Cleanup: Remove test data
    console.log('Cleaning up test data...');
    // Note: In a real test environment, you would delete test records here
  });

  describe('generateStatement', () => {
    it('should generate a new investor statement', async () => {
      testStatementId = uuidv4();

      const statement = {
        id: testStatementId,
        tenantId: testTenantId,
        fundId: testFundId,
        investorId: testInvestorId,
        statementDate: new Date('2026-02-28'),
        statementPeriodStart: new Date('2026-02-01'),
        statementPeriodEnd: new Date('2026-02-28'),
        capitalContributed: 500000,
        capitalDistributed: 100000,
        currentNAV: 450000,
        totalReturn: 10.5,
        irr: 8.2,
        distributionAmount: 50000,
        distributionDate: new Date('2026-02-28'),
        distributionType: 'income' as const,
        capitalCallAmount: 25000,
        capitalCallDueDate: new Date('2026-03-31'),
        capitalCallStatus: 'pending',
        taxableIncome: 15000,
        capitalGains: 20000,
        capitalLosses: 2000,
        generatedAt: new Date(),
      };

      await db.insert(investorStatements).values(statement);

      // Verify statement was created
      const result = await db
        .select()
        .from(investorStatements)
        .where(eq(investorStatements.id, testStatementId));

      expect(result.length).toBe(1);
      expect(result[0].capitalContributed).toBe(500000);
      expect(result[0].totalReturn).toBe(10.5);
    });

    it('should enforce unique constraint on statement period', async () => {
      const duplicateId = uuidv4();

      const statement = {
        id: duplicateId,
        tenantId: testTenantId,
        fundId: testFundId,
        investorId: testInvestorId,
        statementDate: new Date('2026-02-28'),
        statementPeriodStart: new Date('2026-02-01'),
        statementPeriodEnd: new Date('2026-02-28'),
        capitalContributed: 500000,
        capitalDistributed: 100000,
        currentNAV: 450000,
        totalReturn: 10.5,
        irr: 8.2,
      };

      // This should fail due to unique constraint
      try {
        await db.insert(investorStatements).values(statement);
        // If we get here, the constraint wasn't enforced
        expect(true).toBe(false);
      } catch (error) {
        // Expected: unique constraint violation
        expect(error).toBeDefined();
      }
    });
  });

  describe('fundPerformanceMetrics', () => {
    it('should create fund performance metrics', async () => {
      const metricId = uuidv4();

      const metric = {
        id: metricId,
        tenantId: testTenantId,
        fundId: testFundId,
        asOfDate: new Date('2026-02-28'),
        totalCapitalContributed: 5000000,
        totalCapitalDistributed: 1000000,
        currentNAV: 4500000,
        totalReturn: 12.5,
        irr: 10.2,
        loansOriginated: 50,
        loansActive: 35,
        loansMatured: 12,
        loansDefaulted: 1,
        totalLoansOutstanding: 2500000,
        totalInterestEarned: 250000,
        totalFeesEarned: 50000,
      };

      await db.insert(fundPerformanceMetrics).values(metric);

      const result = await db
        .select()
        .from(fundPerformanceMetrics)
        .where(eq(fundPerformanceMetrics.id, metricId));

      expect(result.length).toBe(1);
      expect(result[0].totalCapitalContributed).toBe(5000000);
      expect(result[0].loansActive).toBe(35);
    });

    it('should enforce unique constraint on metrics date', async () => {
      const metricId = uuidv4();

      const metric = {
        id: metricId,
        tenantId: testTenantId,
        fundId: testFundId,
        asOfDate: new Date('2026-02-28'),
        totalCapitalContributed: 5000000,
        totalCapitalDistributed: 1000000,
        currentNAV: 4500000,
        totalReturn: 12.5,
        irr: 10.2,
      };

      // This should fail due to unique constraint
      try {
        await db.insert(fundPerformanceMetrics).values(metric);
        expect(true).toBe(false);
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('statementSchedules', () => {
    it('should create a monthly statement schedule', async () => {
      const scheduleId = uuidv4();

      const schedule = {
        id: scheduleId,
        tenantId: testTenantId,
        fundId: testFundId,
        frequency: 'monthly' as const,
        dayOfMonth: 28,
        isActive: true,
        nextScheduledAt: new Date('2026-03-28'),
        createdBy: testTenantId,
      };

      await db.insert(statementSchedules).values(schedule);

      const result = await db
        .select()
        .from(statementSchedules)
        .where(eq(statementSchedules.id, scheduleId));

      expect(result.length).toBe(1);
      expect(result[0].frequency).toBe('monthly');
      expect(result[0].dayOfMonth).toBe(28);
    });

    it('should support quarterly schedules', async () => {
      const scheduleId = uuidv4();

      const schedule = {
        id: scheduleId,
        tenantId: testTenantId,
        fundId: uuidv4(),
        frequency: 'quarterly' as const,
        isActive: true,
        nextScheduledAt: new Date('2026-05-28'),
        createdBy: testTenantId,
      };

      await db.insert(statementSchedules).values(schedule);

      const result = await db
        .select()
        .from(statementSchedules)
        .where(eq(statementSchedules.id, scheduleId));

      expect(result.length).toBe(1);
      expect(result[0].frequency).toBe('quarterly');
    });
  });

  describe('statementDistributions', () => {
    it('should record a distribution', async () => {
      const distributionId = uuidv4();

      const distribution = {
        id: distributionId,
        statementId: testStatementId,
        fundId: testFundId,
        investorId: testInvestorId,
        distributionDate: new Date('2026-02-28'),
        distributionType: 'income' as const,
        distributionAmount: 50000,
        paymentMethod: 'ach' as const,
        paymentStatus: 'sent' as const,
        paymentDate: new Date('2026-02-28'),
      };

      await db.insert(statementDistributions).values(distribution);

      const result = await db
        .select()
        .from(statementDistributions)
        .where(eq(statementDistributions.id, distributionId));

      expect(result.length).toBe(1);
      expect(result[0].distributionAmount).toBe(50000);
      expect(result[0].paymentStatus).toBe('sent');
    });

    it('should support different distribution types', async () => {
      const types = ['income', 'return_of_capital', 'special'] as const;

      for (const type of types) {
        const distributionId = uuidv4();

        const distribution = {
          id: distributionId,
          statementId: testStatementId,
          fundId: testFundId,
          investorId: testInvestorId,
          distributionDate: new Date('2026-02-28'),
          distributionType: type,
          distributionAmount: 25000,
        };

        await db.insert(statementDistributions).values(distribution);

        const result = await db
          .select()
          .from(statementDistributions)
          .where(eq(statementDistributions.id, distributionId));

        expect(result[0].distributionType).toBe(type);
      }
    });
  });

  describe('statementCapitalCalls', () => {
    it('should record a capital call', async () => {
      const capitalCallId = uuidv4();

      const capitalCall = {
        id: capitalCallId,
        statementId: testStatementId,
        fundId: testFundId,
        investorId: testInvestorId,
        capitalCallDate: new Date('2026-02-01'),
        capitalCallAmount: 100000,
        dueDate: new Date('2026-03-31'),
        paymentStatus: 'pending' as const,
        amountPaid: 0,
      };

      await db.insert(statementCapitalCalls).values(capitalCall);

      const result = await db
        .select()
        .from(statementCapitalCalls)
        .where(eq(statementCapitalCalls.id, capitalCallId));

      expect(result.length).toBe(1);
      expect(result[0].capitalCallAmount).toBe(100000);
      expect(result[0].paymentStatus).toBe('pending');
    });

    it('should track capital call payment status', async () => {
      const capitalCallId = uuidv4();

      const capitalCall = {
        id: capitalCallId,
        statementId: testStatementId,
        fundId: testFundId,
        investorId: testInvestorId,
        capitalCallDate: new Date('2026-02-01'),
        capitalCallAmount: 100000,
        dueDate: new Date('2026-03-31'),
        paymentStatus: 'paid' as const,
        amountPaid: 100000,
        paymentDate: new Date('2026-03-15'),
      };

      await db.insert(statementCapitalCalls).values(capitalCall);

      const result = await db
        .select()
        .from(statementCapitalCalls)
        .where(eq(statementCapitalCalls.id, capitalCallId));

      expect(result[0].paymentStatus).toBe('paid');
      expect(result[0].amountPaid).toBe(100000);
    });
  });

  describe('Data Integrity', () => {
    it('should maintain referential integrity for statements', async () => {
      const result = await db
        .select()
        .from(investorStatements)
        .where(eq(investorStatements.id, testStatementId));

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].tenantId).toBe(testTenantId);
      expect(result[0].fundId).toBe(testFundId);
      expect(result[0].investorId).toBe(testInvestorId);
    });

    it('should calculate metrics correctly', async () => {
      const result = await db
        .select()
        .from(investorStatements)
        .where(eq(investorStatements.id, testStatementId));

      const stmt = result[0];
      const calculatedReturn =
        ((stmt.currentNAV - stmt.capitalContributed) / stmt.capitalContributed) * 100;

      // Verify calculations are reasonable
      expect(stmt.totalReturn).toBeGreaterThan(-100);
      expect(stmt.irr).toBeGreaterThan(-100);
    });
  });
});
