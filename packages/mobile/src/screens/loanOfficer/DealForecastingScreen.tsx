import React, { useEffect, useState } from 'react';
import { View, ScrollView, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { DealForecastingService, DealForecast, ForecastMetrics } from '../../services/forecastingService';
import { useAuth } from '../../contexts/AuthContext';

export const DealForecastingScreen: React.FC = () => {
  const { user } = useAuth();
  const [forecasts, setForecasts] = useState<DealForecast[]>([]);
  const [metrics, setMetrics] = useState<ForecastMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadForecasts();
  }, [user?.id]);

  const loadForecasts = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      const [forecastsData, metricsData] = await Promise.all([
        DealForecastingService.getPortfolioForecasts(user.id.toString()),
        DealForecastingService.getForecastMetrics(user.id.toString()),
      ]);

      setForecasts(DealForecastingService.prioritizeDealsByForecast(forecastsData));
      setMetrics(metricsData);
      setError(null);
    } catch (err) {
      setError('Failed to load forecasts');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Deal Forecasting</Text>
        <TouchableOpacity onPress={loadForecasts}>
          <MaterialCommunityIcons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {metrics && (
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Avg Close Probability</Text>
            <Text style={styles.metricValue}>
              {(metrics.averageCloseProbability * 100).toFixed(0)}%
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Avg Time to Close</Text>
            <Text style={styles.metricValue}>
              {Math.round(metrics.averageTimeToClose / (1000 * 60 * 60 * 24))} days
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Ready to Close</Text>
            <Text style={[styles.metricValue, { color: '#34C759' }]}>
              {metrics.readyToCloseCount}
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>At Risk</Text>
            <Text style={[styles.metricValue, { color: '#FF3B30' }]}>
              {metrics.atRiskCount}
            </Text>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Deal Predictions</Text>
        {forecasts.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="chart-line" size={48} color="#ccc" />
            <Text style={styles.emptyStateText}>No forecasts available</Text>
          </View>
        ) : (
          forecasts.map((forecast) => (
            <View key={forecast.dealId} style={styles.forecastCard}>
              <View style={styles.forecastHeader}>
                <View>
                  <Text style={styles.dealId}>Deal {forecast.dealId.slice(0, 8)}</Text>
                  <Text style={styles.closeProbability}>
                    {DealForecastingService.formatCloseProbability(forecast.closeProbability)}
                  </Text>
                </View>
                <View style={styles.probabilityBadge}>
                  <Text style={styles.probabilityText}>
                    {(forecast.closeProbability * 100).toFixed(0)}%
                  </Text>
                </View>
              </View>

              <View style={styles.forecastDetails}>
                <View style={styles.detailRow}>
                  <MaterialCommunityIcons name="calendar" size={16} color="#666" />
                  <Text style={styles.detailText}>
                    Est. Close: {DealForecastingService.formatEstimatedCloseDate(forecast.estimatedCloseDate)}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <MaterialCommunityIcons name="shield-alert" size={16} color="#FF9500" />
                  <Text style={styles.detailText}>
                    Risk Score: {DealForecastingService.calculateRiskScore(forecast.riskFactors).toFixed(0)}/100
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <MaterialCommunityIcons name="target" size={16} color="#007AFF" />
                  <Text style={styles.detailText}>
                    Confidence: {(forecast.confidenceScore * 100).toFixed(0)}%
                  </Text>
                </View>
              </View>

              {forecast.riskFactors.length > 0 && (
                <View style={styles.riskFactorsSection}>
                  <Text style={styles.riskFactorsTitle}>Risk Factors</Text>
                  {forecast.riskFactors.map((factor, index) => (
                    <View key={index} style={styles.riskFactor}>
                      <View
                        style={[
                          styles.riskSeverityBadge,
                          {
                            backgroundColor:
                              factor.severity === 'critical'
                                ? '#FF3B30'
                                : factor.severity === 'high'
                                ? '#FF9500'
                                : factor.severity === 'medium'
                                ? '#FFCC00'
                                : '#34C759',
                          },
                        ]}
                      >
                        <Text style={styles.riskSeverityText}>{factor.severity[0].toUpperCase()}</Text>
                      </View>
                      <View style={styles.riskFactorContent}>
                        <Text style={styles.riskFactorName}>{factor.name}</Text>
                        <Text style={styles.riskFactorDescription}>{factor.description}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  errorBanner: {
    backgroundColor: '#FFE5E5',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 6,
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 14,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    paddingVertical: 12,
    gap: 8,
  },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#007AFF',
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyStateText: {
    color: '#999',
    marginTop: 8,
  },
  forecastCard: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  forecastHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dealId: {
    fontSize: 14,
    fontWeight: '600',
  },
  closeProbability: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  probabilityBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  probabilityText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  forecastDetails: {
    gap: 8,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 12,
    color: '#333',
  },
  riskFactorsSection: {
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingTop: 12,
  },
  riskFactorsTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  riskFactor: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  riskSeverityBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  riskSeverityText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 12,
  },
  riskFactorContent: {
    flex: 1,
  },
  riskFactorName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  riskFactorDescription: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
});
