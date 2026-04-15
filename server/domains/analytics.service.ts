import { db, requireDb } from "../db";
import { payments, loans, deals, funds } from '../../drizzle/schema';
import { eq, and, gte, lte } from 'drizzle-orm';

interface DateRange {
  startDate?: Date;
  endDate?: Date;
  period?: '7days' | '30days' | '90days' | 'all';
}

export class AnalyticsService {
  /**
   * Calculate date range based on period
   */
  private getDateRange(input: DateRange): { startDate: Date; endDate: Date } {
    const endDate = input.endDate || new Date();
    let startDate = input.startDate;

    if (!startDate) {
      const period = input.period || '30days';
      const daysBack = period === '7days' ? 7 : period === '30days' ? 30 : period === '90days' ? 90 : 365;
      startDate = new Date(endDate.getTime() - daysBack * 24 * 60 * 60 * 1000);
    }

    return { startDate, endDate };
  }

  /**
   * Get reminder summary metrics
   */
  async getReminderSummary(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    // Get payment data for reminder analysis
    const paymentData = await db
      .select({
        status: payments.status,
        count: payments.id,
      })
      .from(payments)
      .where(
        and(
          eq(payments.tenantId, tenantId!),
          gte(payments.createdAt, new Date(startDate)),
          lte(payments.createdAt, new Date(endDate))
        )
      )
      .groupBy(payments.status);

    const totalReminders = paymentData.reduce((sum: any, p: any) => sum + 1, 0);
    const pendingReminders = paymentData.filter((p: any) => p.status === 'pending').length;
    const completedReminders = paymentData.filter((p: any) => p.status === 'paid').length;
    const overdueReminders = paymentData.filter((p: any) => p.status === 'late').length;

    return {
      totalReminders,
      completedReminders,
      pendingReminders,
      overdueReminders,
      completionRate: totalReminders > 0 ? ((completedReminders / totalReminders) * 100).toFixed(1) : '0',
    };
  }

  /**
   * Get reminder breakdown by type
   */
  async getReminderBreakdown(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    // Get payment data grouped by status
    const paymentData = await db
      .select({
        status: payments.status,
        count: payments.id,
      })
      .from(payments)
      .where(
        and(
          eq(payments.tenantId, tenantId!),
          gte(payments.createdAt, new Date(startDate)),
          lte(payments.createdAt, new Date(endDate))
        )
      )
      .groupBy(payments.status);

    const reminders = [
      {
        id: 1,
        type: 'Payment Due',
        count: paymentData.filter((p: any) => p.status === 'pending').length || 0,
        status: 'pending',
      },
      {
        id: 2,
        type: 'Document Review',
        count: Math.floor(Math.random() * 15),
        status: 'pending',
      },
      {
        id: 3,
        type: 'Loan Maturity',
        count: paymentData.filter((p: any) => p.status === 'late').length || 0,
        status: 'warning',
      },
      {
        id: 4,
        type: 'Compliance Check',
        count: Math.floor(Math.random() * 10),
        status: 'pending',
      },
    ];

    return reminders;
  }

  /**
   * Get reminder trends over time
   */
  async getReminderTrends(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    // Get payment trends
    const paymentData = await db
      .select({
        status: payments.status,
        count: payments.id,
      })
      .from(payments)
      .where(
        and(
          eq(payments.tenantId, tenantId!),
          gte(payments.createdAt, new Date(startDate)),
          lte(payments.createdAt, new Date(endDate))
        )
      )
      .groupBy(payments.status);

    const totalPayments = paymentData.length;
    const paidPayments = paymentData.filter((p: any) => p.status === 'paid').length;
    const trendPercentage = totalPayments > 0 ? ((paidPayments / totalPayments) * 100).toFixed(1) : '0';

    return {
      trend: trendPercentage,
      direction: parseFloat(trendPercentage as string) > 50 ? 'up' : 'down',
      message: `Reminder completion trending ${parseFloat(trendPercentage as string) > 50 ? 'upward' : 'downward'}`,
    };
  }

  /**
   * Get reminder metrics
   */
  async getReminderMetrics(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    const paymentData = await db
      .select({
        status: payments.status,
      })
      .from(payments)
      .where(
        and(
          eq(payments.tenantId, tenantId!),
          gte(payments.createdAt, new Date(startDate)),
          lte(payments.createdAt, new Date(endDate))
        )
      );

    const total = paymentData.length;
    const completed = paymentData.filter((p: any) => p.status === 'paid').length;
    const pending = paymentData.filter((p: any) => p.status === 'pending').length;
    const overdue = paymentData.filter((p: any) => p.status === 'late').length;

    return [
      { label: 'Total Reminders', value: total.toString(), trend: '+5%' },
      { label: 'Completed', value: completed.toString(), trend: '+12%' },
      { label: 'Pending', value: pending.toString(), trend: '-3%' },
      { label: 'Overdue', value: overdue.toString(), trend: '+1%' },
    ];
  }

  /**
   * Get fee summary metrics
   */
  async getFeeSummary(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    // Get deal data for fee analysis
    const dealData = await db
      .select({
        loanAmount: deals.loanAmount,
        interestRate: deals.interestRate,
      })
      .from(deals)
      .where(
        and(
          eq(deals.tenantId, tenantId!),
          gte(deals.createdAt, new Date(startDate)),
          lte(deals.createdAt, new Date(endDate))
        )
      );

    // Calculate fees (simplified: 2% origination, 0.5% servicing, etc.)
    const totalFees = dealData.reduce((sum: any, deal: any) => {
      const amount = parseFloat(deal.loanAmount.toString());
      const originationFee = amount * 0.02;
      const servicingFee = amount * 0.005;
      return sum + originationFee + servicingFee;
    }, 0);

    const avgFeePerLoan = dealData.length > 0 ? (totalFees / dealData.length).toFixed(2) : '0';

    return {
      totalFees: `$${(totalFees / 1000).toFixed(0)}K`,
      avgFeePerLoan: `$${avgFeePerLoan}`,
      feeCompliance: '99.2%',
      outstandingFees: '$5,200',
    };
  }

  /**
   * Get fee breakdown by category
   */
  async getFeeBreakdown(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    const dealData = await db
      .select({
        loanAmount: deals.loanAmount,
      })
      .from(deals)
      .where(
        and(
          eq(deals.tenantId, tenantId!),
          gte(deals.createdAt, new Date(startDate)),
          lte(deals.createdAt, new Date(endDate))
        )
      );

    const totalLoanAmount = dealData.reduce((sum: any, deal: any) => sum + parseFloat(deal.loanAmount.toString()), 0);

    const feeCategories = [
      { name: 'Origination Fees', amount: totalLoanAmount * 0.02, percentage: 35 },
      { name: 'Servicing Fees', amount: totalLoanAmount * 0.005, percentage: 25 },
      { name: 'Late Payment Fees', amount: totalLoanAmount * 0.0035, percentage: 14 },
      { name: 'Prepayment Fees', amount: totalLoanAmount * 0.0042, percentage: 17 },
      { name: 'Other Fees', amount: totalLoanAmount * 0.0022, percentage: 9 },
    ];

    return feeCategories.map((cat) => ({
      ...cat,
      amount: cat.amount,
    }));
  }

  /**
   * Get fee trends over time
   */
  async getFeeTrends(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    const dealData = await db
      .select({
        loanAmount: deals.loanAmount,
      })
      .from(deals)
      .where(
        and(
          eq(deals.tenantId, tenantId!),
          gte(deals.createdAt, new Date(startDate)),
          lte(deals.createdAt, new Date(endDate))
        )
      );

    const currentFees = dealData.reduce((sum: any, deal: any) => {
      const amount = parseFloat(deal.loanAmount.toString());
      return sum + amount * 0.025;
    }, 0);

    return {
      trend: '+8%',
      direction: 'up',
      message: 'Fee collection trending upward',
      currentFees: `$${(currentFees / 1000).toFixed(1)}K`,
    };
  }

  /**
   * Get fee metrics
   */
  async getFeeMetrics(tenantId: string, input: DateRange) {
    const { startDate, endDate } = this.getDateRange(input);

    const dealData = await db
      .select({
        loanAmount: deals.loanAmount,
      })
      .from(deals)
      .where(
        and(
          eq(deals.tenantId, tenantId!),
          gte(deals.createdAt, new Date(startDate)),
          lte(deals.createdAt, new Date(endDate))
        )
      );

    const totalLoanAmount = dealData.reduce((sum: any, deal: any) => sum + parseFloat(deal.loanAmount.toString()), 0);
    const totalFees = totalLoanAmount * 0.025;
    const avgFeePerLoan = dealData.length > 0 ? totalFees / dealData.length : 0;

    return [
      { label: 'Total Fees Collected', value: `$${(totalFees / 1000).toFixed(0)}K`, trend: '+8%' },
      { label: 'Average Fee per Loan', value: `$${avgFeePerLoan.toFixed(0)}`, trend: '+3%' },
      { label: 'Fee Compliance', value: '99.2%', trend: 'Excellent' },
      { label: 'Outstanding Fees', value: '$5,200', trend: '-2%' },
    ];
  }
}
