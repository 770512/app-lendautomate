import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle,
  Lightbulb,
  ArrowRight,
  Zap,
  Settings,
  Eye,
  Check,
} from 'lucide-react';

/**
 * Rule Conflict Resolution UI Component
 * 
 * Features:
 * - Display detected conflicts
 * - Show suggested fixes
 * - Preview before/after
 * - One-click resolution
 */

interface Conflict {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: 'overlap' | 'deadzone' | 'contradiction' | 'redundancy';
  rule1: string;
  rule2: string;
  description: string;
  impact: string;
  suggestedFixes: SuggestedFix[];
}

interface SuggestedFix {
  id: string;
  title: string;
  description: string;
  action: string;
  impact: {
    rule1Changes: string[];
    rule2Changes: string[];
  };
  riskLevel: 'low' | 'medium' | 'high';
}

interface ConflictResolutionUIProps {
  conflicts: Conflict[];
  onResolve?: (conflictId: string, fixId: string) => void;
}

export default function RuleConflictResolutionUI({ 
  conflicts = mockConflicts,
  onResolve 
}: ConflictResolutionUIProps) {
  const [selectedConflict, setSelectedConflict] = useState<Conflict | null>(null);
  const [selectedFix, setSelectedFix] = useState<SuggestedFix | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [resolvedConflicts, setResolvedConflicts] = useState<string[]>([]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-300';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
      case 'high':
        return <AlertTriangle className="w-5 h-5" />;
      case 'medium':
        return <AlertCircle className="w-5 h-5" />;
      case 'low':
        return <Lightbulb className="w-5 h-5" />;
      default:
        return null;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'overlap':
        return 'Overlapping Rules';
      case 'deadzone':
        return 'Dead Zone';
      case 'contradiction':
        return 'Contradictory';
      case 'redundancy':
        return 'Redundant';
      default:
        return type;
    }
  };

  const handleResolve = (conflictId: string, fixId: string) => {
    if (onResolve) {
      onResolve(conflictId, fixId);
    }
    setResolvedConflicts([...resolvedConflicts, conflictId]);
    setSelectedConflict(null);
    setSelectedFix(null);
  };

  const activeConflicts = conflicts.filter(c => !resolvedConflicts.includes(c.id));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Rule Conflict Detection</h3>
          <p className="text-sm text-gray-600">
            {activeConflicts.length} conflicts detected • {resolvedConflicts.length} resolved
          </p>
        </div>
        {activeConflicts.length === 0 && (
          <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
            <CheckCircle className="w-4 h-4" />
            No conflicts
          </Badge>
        )}
      </div>

      {/* Conflicts List */}
      <div className="space-y-3">
        {activeConflicts.length === 0 ? (
          <Alert className="bg-green-50 border-green-200">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              All rule conflicts have been resolved. Your rules are operating harmoniously.
            </AlertDescription>
          </Alert>
        ) : (
          activeConflicts.map((conflict) => (
            <Card key={conflict.id} className={`border-2 ${getSeverityColor(conflict.severity)}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    <div className="mt-1">{getSeverityIcon(conflict.severity)}</div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <CardTitle className="text-base">{getTypeLabel(conflict.type)}</CardTitle>
                        <Badge variant="outline" className="text-xs">
                          {conflict.severity.toUpperCase()}
                        </Badge>
                      </div>
                      <CardDescription className="text-sm">
                        <span className="font-semibold text-gray-900">{conflict.rule1}</span>
                        <span className="text-gray-600"> ↔ </span>
                        <span className="font-semibold text-gray-900">{conflict.rule2}</span>
                      </CardDescription>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedConflict(conflict)}
                    className="ml-2"
                  >
                    <Zap className="w-4 h-4 mr-1" />
                    Resolve
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-gray-700">{conflict.description}</p>
                <Alert className="bg-white border-gray-200">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm text-gray-600">
                    {conflict.impact}
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Resolved Conflicts */}
      {resolvedConflicts.length > 0 && (
        <div className="mt-6 pt-6 border-t">
          <h4 className="font-semibold text-gray-900 mb-3">Resolved Conflicts</h4>
          <div className="space-y-2">
            {conflicts
              .filter(c => resolvedConflicts.includes(c.id))
              .map((conflict) => (
                <div key={conflict.id} className="flex items-center gap-2 p-2 bg-green-50 rounded">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-gray-700">
                    {getTypeLabel(conflict.type)}: {conflict.rule1} ↔ {conflict.rule2}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Conflict Resolution Dialog */}
      {selectedConflict && (
        <Dialog open={!!selectedConflict} onOpenChange={() => setSelectedConflict(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Resolve Conflict: {getTypeLabel(selectedConflict.type)}</DialogTitle>
              <DialogDescription>
                {selectedConflict.rule1} ↔ {selectedConflict.rule2}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Conflict Details */}
              <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                <p className="text-sm font-semibold text-gray-900">Conflict Details</p>
                <p className="text-sm text-gray-700">{selectedConflict.description}</p>
                <Alert className="bg-white border-gray-200 mt-2">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm text-gray-600">
                    {selectedConflict.impact}
                  </AlertDescription>
                </Alert>
              </div>

              {/* Suggested Fixes */}
              <div>
                <p className="text-sm font-semibold text-gray-900 mb-3">Suggested Fixes</p>
                <div className="space-y-2">
                  {selectedConflict.suggestedFixes.map((fix) => (
                    <div
                      key={fix.id}
                      className={`p-3 border-2 rounded-lg cursor-pointer transition ${
                        selectedFix?.id === fix.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setSelectedFix(fix)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium text-gray-900">{fix.title}</p>
                          <p className="text-sm text-gray-600">{fix.description}</p>
                        </div>
                        <Badge
                          variant={
                            fix.riskLevel === 'low'
                              ? 'secondary'
                              : fix.riskLevel === 'medium'
                              ? 'outline'
                              : 'destructive'
                          }
                          className="ml-2"
                        >
                          {fix.riskLevel.toUpperCase()} RISK
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-600 bg-white px-2 py-1 rounded">
                        {fix.action}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Selected Fix */}
              {selectedFix && (
                <div className="bg-blue-50 p-4 rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-gray-900">Impact Preview</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowPreview(!showPreview)}
                      className="flex items-center gap-1"
                    >
                      <Eye className="w-4 h-4" />
                      {showPreview ? 'Hide' : 'Show'} Details
                    </Button>
                  </div>

                  {showPreview && (
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900 mb-2">
                          {selectedConflict.rule1} Changes
                        </p>
                        <div className="bg-white p-2 rounded text-xs space-y-1">
                          {selectedFix.impact.rule1Changes.map((change, idx) => (
                            <div key={idx} className="text-gray-700">
                              • {change}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-gray-900 mb-2">
                          {selectedConflict.rule2} Changes
                        </p>
                        <div className="bg-white p-2 rounded text-xs space-y-1">
                          {selectedFix.impact.rule2Changes.map((change, idx) => (
                            <div key={idx} className="text-gray-700">
                              • {change}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setSelectedConflict(null)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  disabled={!selectedFix}
                  onClick={() => {
                    if (selectedFix) {
                      handleResolve(selectedConflict.id, selectedFix.id);
                    }
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  Apply Fix
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// Mock conflicts for demonstration
const mockConflicts: Conflict[] = [
  {
    id: 'conflict_1',
    severity: 'high',
    type: 'overlap',
    rule1: 'Auto-Approve Low Risk',
    rule2: 'Manual Review Medium Risk',
    description:
      'Both rules apply to loans with risk scores between 30-40, creating overlapping approval paths.',
    impact:
      'Some applications may be approved automatically when they should require manual review, leading to increased risk exposure.',
    suggestedFixes: [
      {
        id: 'fix_1',
        title: 'Adjust Risk Score Boundaries',
        description: 'Modify the risk score ranges to eliminate overlap',
        action: 'Set Auto-Approve to 0-30, Manual Review to 30-60',
        impact: {
          rule1Changes: ['Risk score range: 0-40 → 0-30'],
          rule2Changes: ['Risk score range: 30-80 → 30-60'],
        },
        riskLevel: 'low',
      },
      {
        id: 'fix_2',
        title: 'Add Credit Score Condition',
        description: 'Use credit score as tiebreaker for overlapping risk scores',
        action: 'Add credit_score >= 680 to Auto-Approve rule',
        impact: {
          rule1Changes: ['Add condition: credit_score >= 680'],
          rule2Changes: ['No changes'],
        },
        riskLevel: 'medium',
      },
    ],
  },
  {
    id: 'conflict_2',
    severity: 'critical',
    type: 'deadzone',
    rule1: 'Auto-Approve Low Risk',
    rule2: 'Auto-Reject High Risk',
    description:
      'No rule covers applications with risk scores between 50-70, creating a dead zone where applications are not processed.',
    impact:
      'Applications in the 50-70 risk score range will not be automatically processed and will remain in pending status indefinitely.',
    suggestedFixes: [
      {
        id: 'fix_3',
        title: 'Create Manual Review Rule',
        description: 'Add a new rule to handle the dead zone',
        action: 'Create rule: Manual Review for risk scores 50-70',
        impact: {
          rule1Changes: ['No changes'],
          rule2Changes: ['No changes'],
        },
        riskLevel: 'low',
      },
      {
        id: 'fix_4',
        title: 'Expand Existing Rules',
        description: 'Extend Auto-Approve or Auto-Reject to cover the gap',
        action: 'Expand Auto-Approve to 0-60 with additional conditions',
        impact: {
          rule1Changes: ['Risk score range: 0-40 → 0-60', 'Add: credit_score >= 700'],
          rule2Changes: ['No changes'],
        },
        riskLevel: 'high',
      },
    ],
  },
];
