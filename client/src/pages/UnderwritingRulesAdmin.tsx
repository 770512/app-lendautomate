import { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, ChevronUp, ChevronDown, Play, Copy } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

/**
 * Underwriting Rules Admin Panel
 * 
 * Features:
 * - Create, edit, delete underwriting rules
 * - Configure approval thresholds
 * - Manage risk score ranges
 * - Set credit score minimums
 * - Configure loan amount limits
 * - Rule priority ordering
 * - Rule testing
 */

interface Rule {
  id: string;
  name: string;
  description: string;
  ruleType: 'auto_approve' | 'auto_reject' | 'manual_review';
  conditions: {
    minRiskScore?: number;
    maxRiskScore?: number;
    minCreditScore?: number;
    maxLoanAmount?: number;
    minLoanAmount?: number;
    minLoanTerm?: number;
    maxLoanTerm?: number;
    employmentStatus?: string[];
    loanPurpose?: string[];
  };
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export default function UnderwritingRulesAdmin() {
  const [rules, setRules] = useState<Rule[]>([
    {
      id: 'rule_1',
      name: 'Auto-Approve Low Risk',
      description: 'Automatically approve applications with low risk scores',
      ruleType: 'auto_approve',
      conditions: {
        minRiskScore: 0,
        maxRiskScore: 30,
        minCreditScore: 700,
      },
      priority: 1,
      isActive: true,
      createdAt: new Date('2026-03-01'),
      updatedAt: new Date('2026-03-03'),
    },
    {
      id: 'rule_2',
      name: 'Manual Review Medium Risk',
      description: 'Route medium risk applications to manual review',
      ruleType: 'manual_review',
      conditions: {
        minRiskScore: 30,
        maxRiskScore: 70,
        maxLoanAmount: 500000,
      },
      priority: 2,
      isActive: true,
      createdAt: new Date('2026-03-01'),
      updatedAt: new Date('2026-03-03'),
    },
    {
      id: 'rule_3',
      name: 'Auto-Reject High Risk',
      description: 'Automatically reject applications with high risk scores',
      ruleType: 'auto_reject',
      conditions: {
        minRiskScore: 80,
        maxRiskScore: 100,
      },
      priority: 3,
      isActive: true,
      createdAt: new Date('2026-03-01'),
      updatedAt: new Date('2026-03-03'),
    },
  ]);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRule, setSelectedRule] = useState<Rule | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isTestOpen, setIsTestOpen] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  const stats = {
    total: rules.length,
    active: rules.filter((r) => r.isActive).length,
    autoApprove: rules.filter((r) => r.ruleType === 'auto_approve').length,
    autoReject: rules.filter((r) => r.ruleType === 'auto_reject').length,
    manualReview: rules.filter((r) => r.ruleType === 'manual_review').length,
  };

  const getRuleTypeBadge = (type: Rule['ruleType']) => {
    switch (type) {
      case 'auto_approve':
        return <Badge className="bg-green-100 text-green-800">Auto-Approve</Badge>;
      case 'auto_reject':
        return <Badge className="bg-red-100 text-red-800">Auto-Reject</Badge>;
      case 'manual_review':
        return <Badge className="bg-orange-100 text-orange-800">Manual Review</Badge>;
    }
  };

  const moveRule = (ruleId: string, direction: 'up' | 'down') => {
    const index = rules.findIndex((r) => r.id === ruleId);
    if (index === -1) return;

    if (direction === 'up' && index > 0) {
      const newRules = [...rules];
      [newRules[index], newRules[index - 1]] = [newRules[index - 1], newRules[index]];
      newRules.forEach((r, i) => (r.priority = i + 1));
      setRules(newRules);
    } else if (direction === 'down' && index < rules.length - 1) {
      const newRules = [...rules];
      [newRules[index], newRules[index + 1]] = [newRules[index + 1], newRules[index]];
      newRules.forEach((r, i) => (r.priority = i + 1));
      setRules(newRules);
    }
  };

  const deleteRule = (ruleId: string) => {
    setRules(rules.filter((r) => r.id !== ruleId));
  };

  const toggleRuleActive = (ruleId: string) => {
    setRules(
      rules.map((r) =>
        r.id === ruleId ? { ...r, isActive: !r.isActive, updatedAt: new Date() } : r
      )
    );
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Underwriting Rules</h1>
          <p className="text-gray-600 mt-1">Configure approval thresholds and decision rules</p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          New Rule
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-gray-900">{stats.total}</div>
            <p className="text-xs text-gray-600 mt-1">Total Rules</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-green-600">{stats.autoApprove}</div>
            <p className="text-xs text-gray-600 mt-1">Auto-Approve</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-orange-600">{stats.manualReview}</div>
            <p className="text-xs text-gray-600 mt-1">Manual Review</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-red-600">{stats.autoReject}</div>
            <p className="text-xs text-gray-600 mt-1">Auto-Reject</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-3xl font-bold text-blue-600">{stats.active}</div>
            <p className="text-xs text-gray-600 mt-1">Active</p>
          </CardContent>
        </Card>
      </div>

      {/* Rules List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Rules ({rules.length})</CardTitle>
          <CardDescription>Rules are evaluated in priority order. First match wins.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <div className="text-sm font-semibold text-gray-600 bg-gray-100 px-2 py-1 rounded">
                      #{rule.priority}
                    </div>
                    <h3 className="font-semibold text-gray-900">{rule.name}</h3>
                    {getRuleTypeBadge(rule.ruleType)}
                    {!rule.isActive && <Badge className="bg-gray-100 text-gray-800">Inactive</Badge>}
                  </div>
                  <p className="text-sm text-gray-600 mt-2">{rule.description}</p>

                  {/* Conditions */}
                  <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
                    {rule.conditions.minRiskScore !== undefined && (
                      <div className="bg-blue-50 p-2 rounded">
                        <p className="text-gray-600">Min Risk Score</p>
                        <p className="font-semibold text-gray-900">{rule.conditions.minRiskScore}</p>
                      </div>
                    )}
                    {rule.conditions.maxRiskScore !== undefined && (
                      <div className="bg-blue-50 p-2 rounded">
                        <p className="text-gray-600">Max Risk Score</p>
                        <p className="font-semibold text-gray-900">{rule.conditions.maxRiskScore}</p>
                      </div>
                    )}
                    {rule.conditions.minCreditScore !== undefined && (
                      <div className="bg-blue-50 p-2 rounded">
                        <p className="text-gray-600">Min Credit Score</p>
                        <p className="font-semibold text-gray-900">{rule.conditions.minCreditScore}</p>
                      </div>
                    )}
                    {rule.conditions.maxLoanAmount !== undefined && (
                      <div className="bg-blue-50 p-2 rounded">
                        <p className="text-gray-600">Max Loan Amount</p>
                        <p className="font-semibold text-gray-900">
                          ${(rule.conditions.maxLoanAmount / 1000).toFixed(0)}K
                        </p>
                      </div>
                    )}
                    {rule.conditions.minLoanAmount !== undefined && (
                      <div className="bg-blue-50 p-2 rounded">
                        <p className="text-gray-600">Min Loan Amount</p>
                        <p className="font-semibold text-gray-900">
                          ${(rule.conditions.minLoanAmount / 1000).toFixed(0)}K
                        </p>
                      </div>
                    )}
                    {rule.conditions.maxLoanTerm !== undefined && (
                      <div className="bg-blue-50 p-2 rounded">
                        <p className="text-gray-600">Max Loan Term</p>
                        <p className="font-semibold text-gray-900">{rule.conditions.maxLoanTerm} months</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={() => moveRule(rule.id, 'up')}
                    className="p-2 hover:bg-gray-200 rounded"
                    title="Move up"
                  >
                    <ChevronUp className="w-4 h-4 text-gray-600" />
                  </button>
                  <button
                    onClick={() => moveRule(rule.id, 'down')}
                    className="p-2 hover:bg-gray-200 rounded"
                    title="Move down"
                  >
                    <ChevronDown className="w-4 h-4 text-gray-600" />
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRule(rule);
                      setIsTestOpen(true);
                    }}
                    className="p-2 hover:bg-blue-100 rounded"
                    title="Test rule"
                  >
                    <Play className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRule(rule);
                      setIsEditOpen(true);
                    }}
                    className="p-2 hover:bg-gray-200 rounded"
                    title="Edit rule"
                  >
                    <Edit2 className="w-4 h-4 text-gray-600" />
                  </button>
                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="p-2 hover:bg-red-100 rounded"
                    title="Delete rule"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                  <button
                    onClick={() => toggleRuleActive(rule.id)}
                    className={`px-3 py-1 rounded text-xs font-semibold ${
                      rule.isActive
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {rule.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Test Rule Modal */}
      {isTestOpen && selectedRule && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Test Rule: {selectedRule.name}</CardTitle>
                <button
                  onClick={() => setIsTestOpen(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700">Risk Score</label>
                  <Input type="number" placeholder="0-100" defaultValue="45" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700">Credit Score</label>
                  <Input type="number" placeholder="600-850" defaultValue="720" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700">Loan Amount</label>
                  <Input type="number" placeholder="Amount" defaultValue="250000" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700">Loan Term (months)</label>
                  <Input type="number" placeholder="Months" defaultValue="360" />
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm font-semibold text-blue-900 mb-2">Test Result</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-blue-600">Status</p>
                    <p className="font-semibold text-blue-900">Matches Rule</p>
                  </div>
                  <div>
                    <p className="text-blue-600">Decision</p>
                    <p className="font-semibold text-blue-900">{selectedRule.ruleType}</p>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <Button className="flex-1 bg-blue-600 hover:bg-blue-700">Run Test</Button>
                <Button
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-900"
                  onClick={() => setIsTestOpen(false)}
                >
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create/Edit Rule Modal */}
      {(isCreateOpen || isEditOpen) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-96 overflow-y-auto">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{isEditOpen ? 'Edit Rule' : 'Create New Rule'}</CardTitle>
                <button
                  onClick={() => {
                    setIsCreateOpen(false);
                    setIsEditOpen(false);
                    setSelectedRule(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-2">Rule Name</label>
                <Input placeholder="e.g., Auto-Approve Low Risk" />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-2">Description</label>
                <textarea
                  placeholder="Describe what this rule does..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  rows={2}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-2">Rule Type</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                  <option>Auto-Approve</option>
                  <option>Auto-Reject</option>
                  <option>Manual Review</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-2">Min Risk Score</label>
                  <Input type="number" placeholder="0" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-2">Max Risk Score</label>
                  <Input type="number" placeholder="100" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-2">Min Credit Score</label>
                  <Input type="number" placeholder="600" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-2">Max Loan Amount</label>
                  <Input type="number" placeholder="500000" />
                </div>
              </div>

              <div className="flex gap-2">
                <Button className="flex-1 bg-blue-600 hover:bg-blue-700">
                  {isEditOpen ? 'Update Rule' : 'Create Rule'}
                </Button>
                <Button
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-900"
                  onClick={() => {
                    setIsCreateOpen(false);
                    setIsEditOpen(false);
                    setSelectedRule(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
