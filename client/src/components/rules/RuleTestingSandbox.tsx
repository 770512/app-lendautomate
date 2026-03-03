import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Play,
  RotateCcw,
  Save,
  Download,
  CheckCircle,
  AlertCircle,
  Clock,
  TrendingUp,
} from 'lucide-react';

/**
 * Rule Testing Sandbox Component
 * 
 * Features:
 * - Test rules with sample loan scenarios
 * - View decision paths with condition matching
 * - Compare multiple scenarios
 * - Save test cases
 */

interface TestScenario {
  id: string;
  name: string;
  riskScore: number;
  creditScore: number;
  loanAmount: number;
  employmentStatus: 'employed' | 'self_employed' | 'unemployed';
  loanPurpose: 'refinance' | 'purchase' | 'cash_out';
}

interface RuleEvaluationResult {
  ruleId: string;
  ruleName: string;
  matched: boolean;
  conditions: {
    field: string;
    expected: string;
    actual: string;
    matched: boolean;
  }[];
  decision: 'approve' | 'reject' | 'manual_review';
  processingTime: number;
}

interface RuleTestingSandboxProps {
  onTestScenario?: (scenario: TestScenario) => void;
}

export default function RuleTestingSandbox({ onTestScenario }: RuleTestingSandboxProps) {
  const [scenarios, setScenarios] = useState<TestScenario[]>([
    {
      id: 'scenario_1',
      name: 'Low Risk Applicant',
      riskScore: 15,
      creditScore: 780,
      loanAmount: 250000,
      employmentStatus: 'employed',
      loanPurpose: 'purchase',
    },
    {
      id: 'scenario_2',
      name: 'Medium Risk Applicant',
      riskScore: 55,
      creditScore: 650,
      loanAmount: 350000,
      employmentStatus: 'self_employed',
      loanPurpose: 'refinance',
    },
    {
      id: 'scenario_3',
      name: 'High Risk Applicant',
      riskScore: 85,
      creditScore: 550,
      loanAmount: 500000,
      employmentStatus: 'unemployed',
      loanPurpose: 'cash_out',
    },
  ]);

  const [selectedScenario, setSelectedScenario] = useState<TestScenario | null>(scenarios[0]);
  const [customScenario, setCustomScenario] = useState<Partial<TestScenario>>({});
  const [evaluationResults, setEvaluationResults] = useState<RuleEvaluationResult[]>([]);
  const [isEvaluating, setIsEvaluating] = useState(false);

  // Mock evaluation results
  const mockResults: RuleEvaluationResult[] = [
    {
      ruleId: 'rule_1',
      ruleName: 'Auto-Approve Low Risk',
      matched: true,
      conditions: [
        { field: 'Risk Score', expected: '0-30', actual: '15', matched: true },
        { field: 'Credit Score', expected: '700+', actual: '780', matched: true },
        { field: 'Loan Amount', expected: '< $500K', actual: '$250K', matched: true },
      ],
      decision: 'approve',
      processingTime: 2,
    },
    {
      ruleId: 'rule_2',
      ruleName: 'Manual Review Medium Risk',
      matched: false,
      conditions: [
        { field: 'Risk Score', expected: '30-70', actual: '15', matched: false },
        { field: 'Credit Score', expected: '650+', actual: '780', matched: true },
      ],
      decision: 'manual_review',
      processingTime: 0,
    },
  ];

  const handleEvaluate = async () => {
    setIsEvaluating(true);
    if (onTestScenario && selectedScenario) {
      onTestScenario(selectedScenario);
    }
    // Simulate evaluation delay
    setTimeout(() => {
      setEvaluationResults(mockResults);
      setIsEvaluating(false);
    }, 1000);
  };

  const handleReset = () => {
    setEvaluationResults([]);
    setCustomScenario({});
  };

  const handleSaveScenario = () => {
    if (customScenario.name && customScenario.riskScore !== undefined) {
      const newScenario: TestScenario = {
        id: `scenario_${Date.now()}`,
        name: customScenario.name,
        riskScore: customScenario.riskScore,
        creditScore: customScenario.creditScore || 650,
        loanAmount: customScenario.loanAmount || 300000,
        employmentStatus: customScenario.employmentStatus || 'employed',
        loanPurpose: customScenario.loanPurpose || 'purchase',
      };
      setScenarios([...scenarios, newScenario]);
      setSelectedScenario(newScenario);
      setCustomScenario({});
    }
  };

  const getDecisionColor = (decision: string) => {
    switch (decision) {
      case 'approve':
        return 'bg-green-50 border-green-200';
      case 'reject':
        return 'bg-red-50 border-red-200';
      case 'manual_review':
        return 'bg-orange-50 border-orange-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getDecisionBadgeColor = (decision: string) => {
    switch (decision) {
      case 'approve':
        return 'bg-green-100 text-green-800';
      case 'reject':
        return 'bg-red-100 text-red-800';
      case 'manual_review':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Rule Testing Sandbox</h2>
        <p className="text-gray-600 mt-1">Test rules against sample loan scenarios and view decision paths</p>
      </div>

      <Tabs defaultValue="scenarios" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="scenarios">Test Scenarios</TabsTrigger>
          <TabsTrigger value="evaluation">Evaluation Results</TabsTrigger>
          <TabsTrigger value="comparison">Scenario Comparison</TabsTrigger>
        </TabsList>

        {/* Test Scenarios Tab */}
        <TabsContent value="scenarios" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Preset Scenarios */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Preset Scenarios</CardTitle>
                <CardDescription>Select a predefined scenario</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {scenarios.slice(0, 3).map((scenario) => (
                  <button
                    key={scenario.id}
                    onClick={() => setSelectedScenario(scenario)}
                    className={`w-full text-left p-3 rounded-lg border-2 transition ${
                      selectedScenario?.id === scenario.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <p className="font-semibold text-gray-900">{scenario.name}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      Risk: {scenario.riskScore} | Credit: {scenario.creditScore} | Loan: ${scenario.loanAmount.toLocaleString()}
                    </p>
                  </button>
                ))}
              </CardContent>
            </Card>

            {/* Custom Scenario */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Create Custom Scenario</CardTitle>
                <CardDescription>Define your own test case</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Scenario Name</label>
                  <Input
                    placeholder="e.g., High Debt Ratio"
                    value={customScenario.name || ''}
                    onChange={(e) => setCustomScenario({ ...customScenario, name: e.target.value })}
                    className="text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">Risk Score</label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      placeholder="0-100"
                      value={customScenario.riskScore || ''}
                      onChange={(e) =>
                        setCustomScenario({ ...customScenario, riskScore: parseInt(e.target.value) || 0 })
                      }
                      className="text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 block mb-1">Credit Score</label>
                    <Input
                      type="number"
                      min="300"
                      max="850"
                      placeholder="300-850"
                      value={customScenario.creditScore || ''}
                      onChange={(e) =>
                        setCustomScenario({ ...customScenario, creditScore: parseInt(e.target.value) || 650 })
                      }
                      className="text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Loan Amount</label>
                  <Input
                    type="number"
                    placeholder="e.g., 300000"
                    value={customScenario.loanAmount || ''}
                    onChange={(e) =>
                      setCustomScenario({ ...customScenario, loanAmount: parseInt(e.target.value) || 0 })
                    }
                    className="text-sm"
                  />
                </div>
                <Button
                  className="w-full bg-blue-600 hover:bg-blue-700 text-sm"
                  onClick={handleSaveScenario}
                >
                  Save Scenario
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Scenario Details */}
          {selectedScenario && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{selectedScenario.name} - Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-4 mb-4">
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Risk Score</p>
                    <p className="text-2xl font-bold text-gray-900">{selectedScenario.riskScore}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Credit Score</p>
                    <p className="text-2xl font-bold text-gray-900">{selectedScenario.creditScore}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Loan Amount</p>
                    <p className="text-2xl font-bold text-gray-900">${(selectedScenario.loanAmount / 1000).toFixed(0)}K</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-1">Employment</p>
                    <p className="text-lg font-semibold text-gray-900 capitalize">
                      {selectedScenario.employmentStatus.replace('_', ' ')}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
                    onClick={handleEvaluate}
                    disabled={isEvaluating}
                  >
                    <Play className="w-4 h-4" />
                    {isEvaluating ? 'Evaluating...' : 'Evaluate Rules'}
                  </Button>
                  <Button
                    variant="outline"
                    className="flex items-center gap-2"
                    onClick={handleReset}
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Evaluation Results Tab */}
        <TabsContent value="evaluation" className="space-y-4">
          {evaluationResults.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                <Clock className="w-8 h-8 mx-auto mb-2 opacity-20" />
                <p>Run a scenario evaluation to see results</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Final Decision */}
              <Card className={`border-2 ${getDecisionColor(evaluationResults[0]?.decision || 'manual_review')}`}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Final Decision</CardTitle>
                    <Badge className={getDecisionBadgeColor(evaluationResults[0]?.decision || 'manual_review')}>
                      {evaluationResults[0]?.decision === 'approve'
                        ? '✓ Approved'
                        : evaluationResults[0]?.decision === 'reject'
                        ? '✗ Rejected'
                        : '⚠ Manual Review'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600">
                    {evaluationResults[0]?.ruleName} matched after {evaluationResults[0]?.processingTime}ms
                  </p>
                </CardContent>
              </Card>

              {/* Rule Evaluation Details */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Rule Evaluation Path</CardTitle>
                  <CardDescription>How each rule was evaluated</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {evaluationResults.map((result, idx) => (
                    <div
                      key={result.ruleId}
                      className={`border rounded-lg p-4 ${
                        result.matched
                          ? 'border-green-200 bg-green-50'
                          : 'border-gray-200 bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {result.matched ? (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-gray-400" />
                          )}
                          <div>
                            <p className="font-semibold text-gray-900">{result.ruleName}</p>
                            <p className="text-xs text-gray-600">
                              {result.matched ? 'MATCHED' : 'NOT MATCHED'} • {result.processingTime}ms
                            </p>
                          </div>
                        </div>
                        <Badge variant={result.matched ? 'default' : 'outline'}>
                          {idx + 1}
                        </Badge>
                      </div>

                      {/* Conditions */}
                      <div className="space-y-2">
                        {result.conditions.map((condition, condIdx) => (
                          <div
                            key={condIdx}
                            className={`text-xs p-2 rounded flex items-center justify-between ${
                              condition.matched
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            <span>
                              <strong>{condition.field}:</strong> {condition.expected}
                            </span>
                            <span>
                              {condition.actual}
                              {condition.matched ? ' ✓' : ' ✗'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Export Results */}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1 flex items-center gap-2">
                  <Download className="w-4 h-4" />
                  Export Results
                </Button>
                <Button variant="outline" className="flex-1 flex items-center gap-2">
                  <Save className="w-4 h-4" />
                  Save Test Case
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        {/* Scenario Comparison Tab */}
        <TabsContent value="comparison" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Scenario Comparison</CardTitle>
              <CardDescription>Compare decisions across multiple scenarios</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Scenario</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Risk</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Credit</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Loan</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Decision</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Rule Matched</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scenarios.map((scenario) => (
                      <tr key={scenario.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4 text-gray-900 font-medium">{scenario.name}</td>
                        <td className="py-3 px-4 text-gray-600">{scenario.riskScore}</td>
                        <td className="py-3 px-4 text-gray-600">{scenario.creditScore}</td>
                        <td className="py-3 px-4 text-gray-600">${(scenario.loanAmount / 1000).toFixed(0)}K</td>
                        <td className="py-3 px-4">
                          <Badge
                            className={
                              scenario.riskScore < 30
                                ? 'bg-green-100 text-green-800'
                                : scenario.riskScore < 70
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-red-100 text-red-800'
                            }
                          >
                            {scenario.riskScore < 30
                              ? 'Approve'
                              : scenario.riskScore < 70
                              ? 'Manual'
                              : 'Reject'}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-gray-600">
                          {scenario.riskScore < 30
                            ? 'Auto-Approve'
                            : scenario.riskScore < 70
                            ? 'Manual Review'
                            : 'Auto-Reject'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
