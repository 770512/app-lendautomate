import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertCircle, TrendingUp, TrendingDown, Target } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/lib/trpc';

interface BenchmarkMetrics {
  patternId: string;
  patternName: string;
  currentHealthScore: number;
  industryBenchmark: number;
  historicalBaseline: number;
  performanceVsIndustry: number;
  performanceVsBaseline: number;
  errorReductionRate: number;
  falsePositiveRate: number;
  adoptionRate: number;
  trend: 'improving' | 'stable' | 'declining';
}

export function PatternBenchmarkingDashboard() {
  const [benchmarks, setBenchmarks] = useState<BenchmarkMetrics[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState<'performance' | 'errorReduction' | 'falsePositive'>('performance');

  useEffect(() => {
    const loadBenchmarks = async () => {
      try {
        setIsLoading(true);
        // Mock data for demonstration
        const mockBenchmarks: BenchmarkMetrics[] = [
          {
            patternId: 'pat_001',
            patternName: 'Database Connection Timeout',
            currentHealthScore: 0.92,
            industryBenchmark: 0.85,
            historicalBaseline: 0.88,
            performanceVsIndustry: 8.2,
            performanceVsBaseline: 4.5,
            errorReductionRate: 87,
            falsePositiveRate: 0.02,
            adoptionRate: 0.95,
            trend: 'improving',
          },
          {
            patternId: 'pat_002',
            patternName: 'Authentication Failures',
            currentHealthScore: 0.78,
            industryBenchmark: 0.82,
            historicalBaseline: 0.85,
            performanceVsIndustry: -4.9,
            performanceVsBaseline: -8.2,
            errorReductionRate: 72,
            falsePositiveRate: 0.08,
            adoptionRate: 0.88,
            trend: 'declining',
          },
          {
            patternId: 'pat_003',
            patternName: 'API Rate Limiting',
            currentHealthScore: 0.88,
            industryBenchmark: 0.85,
            historicalBaseline: 0.86,
            performanceVsIndustry: 3.5,
            performanceVsBaseline: 2.3,
            errorReductionRate: 81,
            falsePositiveRate: 0.04,
            adoptionRate: 0.92,
            trend: 'stable',
          },
        ];
        setBenchmarks(mockBenchmarks);
      } catch (error) {
        console.error('Failed to load benchmarks:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadBenchmarks();
  }, []);

  const getPerformanceColor = (vsIndustry: number) => {
    if (vsIndustry > 5) return 'text-green-600';
    if (vsIndustry > 0) return 'text-blue-600';
    return 'text-red-600';
  };

  const getTrendIcon = (trend: string) => {
    if (trend === 'improving') return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (trend === 'declining') return <TrendingDown className="w-4 h-4 text-red-600" />;
    return <Target className="w-4 h-4 text-gray-600" />;
  };

  if (isLoading) {
    return <div className="p-6">Loading benchmarks...</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Pattern Performance Benchmarking</h1>
        <p className="text-gray-600 mt-2">Compare your patterns against industry benchmarks and historical baselines</p>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Industry benchmarks are based on anonymized data from similar error suppression patterns. Your patterns are compared against these standards to identify optimization opportunities.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6">
        {benchmarks.map((benchmark) => (
          <Card key={benchmark.patternId}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div>
                    <CardTitle>{benchmark.patternName}</CardTitle>
                    <CardDescription>ID: {benchmark.patternId}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getTrendIcon(benchmark.trend)}
                  <Badge variant={benchmark.trend === 'improving' ? 'default' : benchmark.trend === 'declining' ? 'destructive' : 'secondary'}>
                    {benchmark.trend.charAt(0).toUpperCase() + benchmark.trend.slice(1)}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Performance Metrics */}
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Current Health Score</p>
                  <p className="text-2xl font-bold">{(benchmark.currentHealthScore * 100).toFixed(1)}%</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Industry Benchmark</p>
                  <p className="text-2xl font-bold">{(benchmark.industryBenchmark * 100).toFixed(1)}%</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Historical Baseline</p>
                  <p className="text-2xl font-bold">{(benchmark.historicalBaseline * 100).toFixed(1)}%</p>
                </div>
              </div>

              {/* Comparison Metrics */}
              <div className="grid grid-cols-2 gap-4 border-t pt-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">vs Industry Benchmark</p>
                  <p className={`text-lg font-bold ${getPerformanceColor(benchmark.performanceVsIndustry)}`}>
                    {benchmark.performanceVsIndustry > 0 ? '+' : ''}{benchmark.performanceVsIndustry.toFixed(1)}%
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">vs Historical Baseline</p>
                  <p className={`text-lg font-bold ${getPerformanceColor(benchmark.performanceVsBaseline)}`}>
                    {benchmark.performanceVsBaseline > 0 ? '+' : ''}{benchmark.performanceVsBaseline.toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* Effectiveness Metrics */}
              <div className="grid grid-cols-3 gap-4 border-t pt-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Error Reduction Rate</p>
                  <p className="text-lg font-bold text-green-600">{benchmark.errorReductionRate}%</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">False Positive Rate</p>
                  <p className="text-lg font-bold text-orange-600">{(benchmark.falsePositiveRate * 100).toFixed(2)}%</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">Adoption Rate</p>
                  <p className="text-lg font-bold text-blue-600">{(benchmark.adoptionRate * 100).toFixed(1)}%</p>
                </div>
              </div>

              {/* Recommendations */}
              <div className="border-t pt-4 space-y-3">
                <p className="text-sm font-medium text-gray-600">Recommendations</p>
                {benchmark.performanceVsIndustry < -5 && (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      This pattern is underperforming compared to industry standards. Consider reviewing the pattern configuration or false positive rate.
                    </AlertDescription>
                  </Alert>
                )}
                {benchmark.falsePositiveRate > 0.1 && (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      False positive rate is higher than industry average (0.05). Review pattern specificity to reduce false positives.
                    </AlertDescription>
                  </Alert>
                )}
                {benchmark.performanceVsIndustry > 5 && (
                  <Alert className="bg-green-50 border-green-200">
                    <AlertCircle className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">
                      Excellent performance! This pattern is outperforming industry benchmarks. Consider using it as a template for similar patterns.
                    </AlertDescription>
                  </Alert>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 border-t pt-4">
                <Button variant="outline" size="sm">
                  View Trend History
                </Button>
                <Button variant="outline" size="sm">
                  Compare with Similar Patterns
                </Button>
                {benchmark.performanceVsIndustry < 0 && <Button variant="destructive" size="sm">
                  Optimize Pattern
                </Button>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Summary Statistics */}
      <Card>
        <CardHeader>
          <CardTitle>Portfolio Summary</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-4 gap-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-600">Average Health Score</p>
            <p className="text-2xl font-bold">
              {(
                (benchmarks.reduce((sum, b) => sum + b.currentHealthScore, 0) / benchmarks.length) *
                100
              ).toFixed(1)}
              %
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-600">Patterns Above Benchmark</p>
            <p className="text-2xl font-bold">{benchmarks.filter((b) => b.performanceVsIndustry > 0).length}</p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-600">Improving Trends</p>
            <p className="text-2xl font-bold">{benchmarks.filter((b) => b.trend === 'improving').length}</p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-600">Needs Optimization</p>
            <p className="text-2xl font-bold">{benchmarks.filter((b) => b.performanceVsIndustry < -5).length}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default PatternBenchmarkingDashboard;
