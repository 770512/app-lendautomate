import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ArrowUp, ArrowDown, TrendingUp, Copy } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';

interface PatternComparison {
  patternId: string;
  patternName: string;
  falsePositiveRate: number;
  errorReductionPercent: number;
  affectedUsers: number;
  healthScore: number;
  status: 'active' | 'degraded' | 'critical';
  createdAt: Date;
  lastUpdated: Date;
}

export default function PatternComparisonUI() {
  const { localUser: user } = useLocalAuth();
  const [selectedPatterns, setSelectedPatterns] = useState<string[]>([]);
  const [allPatterns, setAllPatterns] = useState<PatternComparison[]>([]);
  const [comparisonData, setComparisonData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch all patterns
  const { data: patterns } = trpc.patternPerformance.getAll.useQuery(undefined, {
    enabled: !!user,
  });

  useEffect(() => {
    if (patterns) {
      setAllPatterns(patterns);
    }
  }, [patterns]);

  // Generate comparison data when patterns are selected
  useEffect(() => {
    if (selectedPatterns.length > 0) {
      const selected = allPatterns.filter(p => selectedPatterns.includes(p.patternId));
      setComparisonData(selected);
    } else {
      setComparisonData([]);
    }
  }, [selectedPatterns, allPatterns]);

  const handlePatternToggle = (patternId: string) => {
    setSelectedPatterns(prev =>
      prev.includes(patternId)
        ? prev.filter(id => id !== patternId)
        : [...prev, patternId]
    );
  };

  const handleSelectAll = () => {
    if (selectedPatterns.length === allPatterns.length) {
      setSelectedPatterns([]);
    } else {
      setSelectedPatterns(allPatterns.map(p => p.patternId));
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'degraded':
        return 'bg-yellow-100 text-yellow-800';
      case 'critical':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTrendIcon = (current: number, previous: number) => {
    if (current > previous) {
      return <ArrowUp className="w-4 h-4 text-green-600" />;
    } else if (current < previous) {
      return <ArrowDown className="w-4 h-4 text-red-600" />;
    }
    return null;
  };

  const copyPatternConfig = (patternId: string) => {
    const pattern = allPatterns.find(p => p.patternId === patternId);
    if (pattern) {
      navigator.clipboard.writeText(JSON.stringify(pattern, null, 2));
      alert('Pattern configuration copied to clipboard');
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Pattern Performance Comparison</h1>
          <p className="text-gray-600 mt-2">Compare metrics across multiple error suppression patterns</p>
        </div>
      </div>

      {/* Pattern Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Patterns to Compare</CardTitle>
          <CardDescription>Choose 2 or more patterns to compare their performance metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="select-all"
                checked={selectedPatterns.length === allPatterns.length && allPatterns.length > 0}
                onCheckedChange={handleSelectAll}
              />
              <label htmlFor="select-all" className="font-semibold cursor-pointer">
                Select All ({allPatterns.length})
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {allPatterns.map(pattern => (
                <div key={pattern.patternId} className="flex items-start space-x-3 p-3 border rounded-lg">
                  <Checkbox
                    id={pattern.patternId}
                    checked={selectedPatterns.includes(pattern.patternId)}
                    onCheckedChange={() => handlePatternToggle(pattern.patternId)}
                  />
                  <div className="flex-1 min-w-0">
                    <label htmlFor={pattern.patternId} className="font-medium cursor-pointer">
                      {pattern.patternName}
                    </label>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className={getStatusColor(pattern.status)}>
                        {pattern.status}
                      </Badge>
                      <span className="text-sm text-gray-600">Score: {pattern.healthScore.toFixed(0)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Comparison Results */}
      {comparisonData.length > 0 && (
        <>
          {/* Metrics Table */}
          <Card>
            <CardHeader>
              <CardTitle>Performance Metrics Comparison</CardTitle>
              <CardDescription>Side-by-side comparison of key metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-4 font-semibold">Metric</th>
                      {comparisonData.map(pattern => (
                        <th key={pattern.patternId} className="text-left py-2 px-4 font-semibold">
                          {pattern.patternName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b hover:bg-gray-50">
                      <td className="py-2 px-4 font-medium">False Positive Rate</td>
                      {comparisonData.map(pattern => (
                        <td key={pattern.patternId} className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            <span>{(pattern.falsePositiveRate * 100).toFixed(2)}%</span>
                          </div>
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b hover:bg-gray-50">
                      <td className="py-2 px-4 font-medium">Error Reduction %</td>
                      {comparisonData.map(pattern => (
                        <td key={pattern.patternId} className="py-2 px-4">
                          <span className="text-green-600 font-semibold">
                            {pattern.errorReductionPercent.toFixed(1)}%
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b hover:bg-gray-50">
                      <td className="py-2 px-4 font-medium">Affected Users</td>
                      {comparisonData.map(pattern => (
                        <td key={pattern.patternId} className="py-2 px-4">
                          {pattern.affectedUsers.toLocaleString()}
                        </td>
                      ))}
                    </tr>
                    <tr className="hover:bg-gray-50">
                      <td className="py-2 px-4 font-medium">Health Score</td>
                      {comparisonData.map(pattern => (
                        <td key={pattern.patternId} className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full"
                                style={{ width: `${pattern.healthScore}%` }}
                              />
                            </div>
                            <span className="font-semibold">{pattern.healthScore.toFixed(0)}</span>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Error Reduction Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Error Reduction Comparison</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="patternName" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="errorReductionPercent" fill="#10b981" name="Error Reduction %" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* False Positive Rate Chart */}
            <Card>
              <CardHeader>
                <CardTitle>False Positive Rate Comparison</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={comparisonData.map(p => ({
                    ...p,
                    falsePositiveRatePercent: p.falsePositiveRate * 100,
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="patternName" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="falsePositiveRatePercent" fill="#ef4444" name="False Positive Rate %" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Health Score Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Health Score Comparison</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="patternName" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="healthScore" fill="#3b82f6" name="Health Score" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Affected Users Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Affected Users Comparison</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="patternName" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="affectedUsers" fill="#8b5cf6" name="Affected Users" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Best Performer */}
          {comparisonData.length > 0 && (
            <Card className="border-green-200 bg-green-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-600" />
                  Best Performer
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(() => {
                  const best = comparisonData.reduce((prev, current) =>
                    current.healthScore > prev.healthScore ? current : prev
                  );
                  return (
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-semibold">{best.patternName}</h3>
                        <p className="text-gray-600 mt-1">
                          Health Score: <span className="font-semibold text-green-600">{best.healthScore.toFixed(0)}</span>
                        </p>
                        <p className="text-gray-600">
                          Error Reduction: <span className="font-semibold">{best.errorReductionPercent.toFixed(1)}%</span>
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        onClick={() => copyPatternConfig(best.patternId)}
                        className="gap-2"
                      >
                        <Copy className="w-4 h-4" />
                        Copy Configuration
                      </Button>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Empty State */}
      {selectedPatterns.length === 0 && (
        <Card className="text-center py-12">
          <CardContent>
            <p className="text-gray-600">Select 2 or more patterns to start comparing</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
