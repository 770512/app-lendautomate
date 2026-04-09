import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from "react-native";
import { LineChart, BarChart } from "react-native-chart-kit";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { trpc } from "../../lib/trpc";

interface CollectionMetric {
  date: string;
  contactRate: number;
  promiseToPayRate: number;
  recoveryRate: number;
  callsAttempted: number;
  callsConnected: number;
  promisesReceived: number;
  amountRecovered: number;
}

interface AgentComparison {
  agentName: string;
  contactRate: number;
  promiseToPayRate: number;
  recoveryRate: number;
  rank: number;
}

export const CollectionsAnalyticsScreen: React.FC = () => {
  const [timeRange, setTimeRange] = useState<"week" | "month" | "quarter">(
    "month"
  );
  const [metrics, setMetrics] = useState<CollectionMetric[]>([]);
  const [agentComparisons, setAgentComparisons] = useState<AgentComparison[]>(
    []
  );
  const [loading, setLoading] = useState(true);

  const screenWidth = Dimensions.get("window").width;

  useEffect(() => {
    loadAnalytics();
  }, [timeRange]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      // Mock data for now - replace with tRPC call
      const mockMetrics: CollectionMetric[] = [
        {
          date: "Mon",
          contactRate: 65,
          promiseToPayRate: 45,
          recoveryRate: 32,
          callsAttempted: 45,
          callsConnected: 29,
          promisesReceived: 13,
          amountRecovered: 5200,
        },
        {
          date: "Tue",
          contactRate: 72,
          promiseToPayRate: 48,
          recoveryRate: 35,
          callsAttempted: 52,
          callsConnected: 37,
          promisesReceived: 18,
          amountRecovered: 6800,
        },
        {
          date: "Wed",
          contactRate: 68,
          promiseToPayRate: 46,
          recoveryRate: 33,
          callsAttempted: 48,
          callsConnected: 33,
          promisesReceived: 15,
          amountRecovered: 5900,
        },
        {
          date: "Thu",
          contactRate: 75,
          promiseToPayRate: 50,
          recoveryRate: 38,
          callsAttempted: 55,
          callsConnected: 41,
          promisesReceived: 21,
          amountRecovered: 7500,
        },
        {
          date: "Fri",
          contactRate: 70,
          promiseToPayRate: 47,
          recoveryRate: 34,
          callsAttempted: 50,
          callsConnected: 35,
          promisesReceived: 17,
          amountRecovered: 6200,
        },
      ];

      const mockComparisons: AgentComparison[] = [
        {
          agentName: "You",
          contactRate: 70,
          promiseToPayRate: 47.2,
          recoveryRate: 34.4,
          rank: 1,
        },
        {
          agentName: "Agent B",
          contactRate: 68,
          promiseToPayRate: 45.8,
          recoveryRate: 32.1,
          rank: 2,
        },
        {
          agentName: "Agent C",
          contactRate: 65,
          promiseToPayRate: 43.5,
          recoveryRate: 30.2,
          rank: 3,
        },
        {
          agentName: "Agent D",
          contactRate: 72,
          promiseToPayRate: 48.9,
          recoveryRate: 35.8,
          rank: 4,
        },
      ];

      setMetrics(mockMetrics);
      setAgentComparisons(mockComparisons);
    } catch (error) {
      console.error("Error loading analytics:", error);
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

  const contactRateData = {
    labels: metrics.map((m) => m.date),
    datasets: [
      {
        data: metrics.map((m) => m.contactRate),
        color: () => "#007AFF",
        strokeWidth: 2,
      },
    ],
  };

  const performanceData = {
    labels: metrics.map((m) => m.date),
    datasets: [
      {
        data: metrics.map((m) => m.promiseToPayRate),
        color: () => "#34C759",
        strokeWidth: 2,
      },
      {
        data: metrics.map((m) => m.recoveryRate),
        color: () => "#FF9500",
        strokeWidth: 2,
      },
    ],
  };

  const agentComparisonData = {
    labels: agentComparisons.map((a) => a.agentName.substring(0, 3)),
    datasets: [
      {
        data: agentComparisons.map((a) => a.contactRate),
        color: () => "#007AFF",
      },
    ],
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Collection Performance</Text>
        <View style={styles.timeRangeButtons}>
          {(["week", "month", "quarter"] as const).map((range) => (
            <TouchableOpacity
              key={range}
              style={[
                styles.timeRangeButton,
                timeRange === range && styles.timeRangeButtonActive,
              ]}
              onPress={() => setTimeRange(range)}
            >
              <Text
                style={[
                  styles.timeRangeButtonText,
                  timeRange === range && styles.timeRangeButtonTextActive,
                ]}
              >
                {range.charAt(0).toUpperCase() + range.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Key Metrics */}
      <View style={styles.metricsGrid}>
        <View style={styles.metricCard}>
          <View style={styles.metricHeader}>
            <MaterialCommunityIcons
              name="phone-outgoing"
              size={20}
              color="#007AFF"
            />
            <Text style={styles.metricLabel}>Contact Rate</Text>
          </View>
          <Text style={styles.metricValue}>
            {metrics[metrics.length - 1]?.contactRate.toFixed(1)}%
          </Text>
          <Text style={styles.metricTrend}>
            ↑ {(metrics[metrics.length - 1]?.contactRate - metrics[0]?.contactRate).toFixed(1)}% vs start
          </Text>
        </View>

        <View style={styles.metricCard}>
          <View style={styles.metricHeader}>
            <MaterialCommunityIcons
              name="handshake"
              size={20}
              color="#34C759"
            />
            <Text style={styles.metricLabel}>Promise-to-Pay</Text>
          </View>
          <Text style={styles.metricValue}>
            {metrics[metrics.length - 1]?.promiseToPayRate.toFixed(1)}%
          </Text>
          <Text style={styles.metricTrend}>
            ↑ {(metrics[metrics.length - 1]?.promiseToPayRate - metrics[0]?.promiseToPayRate).toFixed(1)}% vs start
          </Text>
        </View>

        <View style={styles.metricCard}>
          <View style={styles.metricHeader}>
            <MaterialCommunityIcons
              name="cash-multiple"
              size={20}
              color="#FF9500"
            />
            <Text style={styles.metricLabel}>Recovery Rate</Text>
          </View>
          <Text style={styles.metricValue}>
            {metrics[metrics.length - 1]?.recoveryRate.toFixed(1)}%
          </Text>
          <Text style={styles.metricTrend}>
            ↑ {(metrics[metrics.length - 1]?.recoveryRate - metrics[0]?.recoveryRate).toFixed(1)}% vs start
          </Text>
        </View>

        <View style={styles.metricCard}>
          <View style={styles.metricHeader}>
            <MaterialCommunityIcons name="currency-usd" size={20} color="#5AC8FA" />
            <Text style={styles.metricLabel}>Amount Recovered</Text>
          </View>
          <Text style={styles.metricValue}>
            ${metrics.reduce((sum, m) => sum + m.amountRecovered, 0) / 1000}K
          </Text>
          <Text style={styles.metricTrend}>
            Total for period
          </Text>
        </View>
      </View>

      {/* Contact Rate Trend */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Contact Rate Trend</Text>
        <LineChart
          data={contactRateData}
          width={screenWidth - 32}
          height={220}
          chartConfig={{
            backgroundColor: "#fff",
            backgroundGradientFrom: "#fff",
            backgroundGradientTo: "#fff",
            decimalPlaces: 0,
            color: () => "#007AFF",
            labelColor: () => "#666",
            style: {
              borderRadius: 8,
            },
          }}
          bezier
          style={styles.chart}
        />
      </View>

      {/* Performance Metrics */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Performance Metrics</Text>
        <LineChart
          data={performanceData}
          width={screenWidth - 32}
          height={220}
          chartConfig={{
            backgroundColor: "#fff",
            backgroundGradientFrom: "#fff",
            backgroundGradientTo: "#fff",
            decimalPlaces: 0,
            color: () => "#007AFF",
            labelColor: () => "#666",
            style: {
              borderRadius: 8,
            },
          }}
          bezier
          style={styles.chart}
        />
        <View style={styles.legendContainer}>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: "#34C759" }]} />
            <Text style={styles.legendText}>Promise-to-Pay Rate</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: "#FF9500" }]} />
            <Text style={styles.legendText}>Recovery Rate</Text>
          </View>
        </View>
      </View>

      {/* Agent Comparison */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Agent Comparison (Contact Rate)</Text>
        <BarChart
          data={agentComparisonData}
          width={screenWidth - 32}
          height={220}
          chartConfig={{
            backgroundColor: "#fff",
            backgroundGradientFrom: "#fff",
            backgroundGradientTo: "#fff",
            decimalPlaces: 0,
            color: () => "#007AFF",
            labelColor: () => "#666",
            style: {
              borderRadius: 8,
            },
          }}
          style={styles.chart}
        />
      </View>

      {/* Agent Rankings */}
      <View style={styles.rankingsContainer}>
        <Text style={styles.chartTitle}>Agent Rankings</Text>
        {agentComparisons.map((agent, index) => (
          <View key={index} style={styles.rankingItem}>
            <View style={styles.rankingRank}>
              <Text style={styles.rankingRankText}>#{agent.rank}</Text>
            </View>
            <View style={styles.rankingInfo}>
              <Text style={styles.rankingName}>{agent.agentName}</Text>
              <View style={styles.rankingMetrics}>
                <Text style={styles.rankingMetric}>
                  Contact: {agent.contactRate.toFixed(1)}%
                </Text>
                <Text style={styles.rankingMetric}>
                  PTP: {agent.promiseToPayRate.toFixed(1)}%
                </Text>
                <Text style={styles.rankingMetric}>
                  Recovery: {agent.recoveryRate.toFixed(1)}%
                </Text>
              </View>
            </View>
            {agent.rank === 1 && (
              <MaterialCommunityIcons
                name="crown"
                size={20}
                color="#FFD700"
              />
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#000",
    marginBottom: 12,
  },
  timeRangeButtons: {
    flexDirection: "row",
    gap: 8,
  },
  timeRangeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#f0f0f0",
  },
  timeRangeButtonActive: {
    backgroundColor: "#007AFF",
  },
  timeRangeButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#666",
  },
  timeRangeButtonTextActive: {
    color: "#fff",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 8,
    paddingVertical: 12,
    gap: 8,
  },
  metricCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  metricHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#666",
    marginLeft: 6,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#000",
    marginBottom: 4,
  },
  metricTrend: {
    fontSize: 10,
    color: "#34C759",
  },
  chartContainer: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000",
    marginBottom: 12,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 8,
  },
  legendContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 4,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 2,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    color: "#666",
  },
  rankingsContainer: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginBottom: 20,
  },
  rankingItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  rankingRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  rankingRankText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
  },
  rankingInfo: {
    flex: 1,
  },
  rankingName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000",
    marginBottom: 4,
  },
  rankingMetrics: {
    flexDirection: "row",
    gap: 12,
  },
  rankingMetric: {
    fontSize: 11,
    color: "#666",
  },
});
