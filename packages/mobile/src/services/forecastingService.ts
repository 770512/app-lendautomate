import { trpc } from '../lib/trpc';

export interface DealForecast {
  dealId: string;
  closeProbability: number;
  estimatedCloseDate: number;
  riskFactors: RiskFactor[];
  confidenceScore: number;
  historicalAccuracy: number;
}

export interface RiskFactor {
  name: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  impact: number;
}

export interface ForecastMetrics {
  averageCloseProbability: number;
  averageTimeToClose: number;
  highRiskDealsCount: number;
  readyToCloseCount: number;
  atRiskCount: number;
}

export class DealForecastingService {
  static async getForecast(dealId: string): Promise<DealForecast | null> {
    try {
      const forecast = await trpc.mobile.getDealForecast.query({ dealId });
      return forecast;
    } catch (error) {
      console.error('Failed to fetch deal forecast:', error);
      return null;
    }
  }

  static async getPortfolioForecasts(userId: string): Promise<DealForecast[]> {
    try {
      const forecasts = await trpc.mobile.getPortfolioForecasts.query({ userId });
      return forecasts;
    } catch (error) {
      console.error('Failed to fetch portfolio forecasts:', error);
      return [];
    }
  }

  static async getForecastMetrics(userId: string): Promise<ForecastMetrics | null> {
    try {
      const metrics = await trpc.mobile.getForecastMetrics.query({ userId });
      return metrics;
    } catch (error) {
      console.error('Failed to fetch forecast metrics:', error);
      return null;
    }
  }

  static calculateRiskScore(riskFactors: RiskFactor[]): number {
    if (riskFactors.length === 0) return 0;

    const severityScores = {
      low: 1,
      medium: 2,
      high: 3,
      critical: 4,
    };

    const totalScore = riskFactors.reduce((sum, factor) => {
      return sum + (severityScores[factor.severity] * factor.impact);
    }, 0);

    return Math.min(100, (totalScore / (riskFactors.length * 4)) * 100);
  }

  static formatCloseProbability(probability: number): string {
    if (probability >= 0.8) return 'Very High';
    if (probability >= 0.6) return 'High';
    if (probability >= 0.4) return 'Medium';
    if (probability >= 0.2) return 'Low';
    return 'Very Low';
  }

  static formatEstimatedCloseDate(timestamp: number): string {
    const date = new Date(timestamp);
    const today = new Date();
    const daysUntil = Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (daysUntil < 0) return 'Overdue';
    if (daysUntil === 0) return 'Today';
    if (daysUntil === 1) return 'Tomorrow';
    if (daysUntil <= 7) return `${daysUntil} days`;
    if (daysUntil <= 30) return `${Math.ceil(daysUntil / 7)} weeks`;
    return `${Math.ceil(daysUntil / 30)} months`;
  }

  static prioritizeDealsByForecast(deals: DealForecast[]): DealForecast[] {
    return [...deals].sort((a, b) => {
      // Sort by close probability (descending)
      if (b.closeProbability !== a.closeProbability) {
        return b.closeProbability - a.closeProbability;
      }
      // Then by estimated close date (ascending)
      return a.estimatedCloseDate - b.estimatedCloseDate;
    });
  }
}
