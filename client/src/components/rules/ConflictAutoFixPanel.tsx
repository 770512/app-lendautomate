import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowRight,
  CheckCircle,
  AlertCircle,
  Zap,
  Eye,
  Copy,
  Undo2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

/**
 * Conflict Auto-Fix Panel Component
 * 
 * Features:
 * - One-click conflict resolution
 * - Preview before applying
 * - Multiple fix strategies
 * - Undo capability
 */

interface ConflictFix {
  id: string;
  type: 'adjust_priority' | 'refine_conditions' | 'split_rule' | 'merge_rules';
  title: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
  preview: string;
  affectedRules: string[];
  estimatedResult: string;
}

interface ConflictAutoFixPanelProps {
  conflictId: string;
  ruleName1: string;
  ruleName2: string;
  conflictDescription: string;
  suggestions?: ConflictFix[];
  onApplyFix?: (fixId: string) => void;
  onPreviewFix?: (fixId: string) => void;
}

export default function ConflictAutoFixPanel({
  conflictId,
  ruleName1,
  ruleName2,
  conflictDescription,
  suggestions,
  onApplyFix,
  onPreviewFix,
}: ConflictAutoFixPanelProps) {
  const [selectedFix, setSelectedFix] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [appliedFixes, setAppliedFixes] = useState<string[]>([]);
  const [expandedFix, setExpandedFix] = useState<string | null>(null);

  // Mock suggestions
  const mockSuggestions: ConflictFix[] = [
    {
      id: 'fix_priority',
      type: 'adjust_priority',
      title: 'Adjust Rule Priority',
      description: 'Reorder rules so more specific rules are evaluated first',
      impact: 'low',
      preview: 'Move "Auto-Approve Low Risk" before "Manual Review Medium Risk"',
      affectedRules: [ruleName1, ruleName2],
      estimatedResult: 'Eliminates overlap by ensuring specific rules are checked first',
    },
    {
      id: 'fix_conditions',
      type: 'refine_conditions',
      title: 'Refine Conditions',
      description: 'Adjust condition ranges to eliminate overlap',
      impact: 'medium',
      preview:
        'Change "Auto-Approve Low Risk" max risk from 50 to 30, and "Manual Review" min risk from 30 to 31',
      affectedRules: [ruleName1, ruleName2],
      estimatedResult: 'Creates clear boundary between rules with no overlap',
    },
    {
      id: 'fix_split',
      type: 'split_rule',
      title: 'Split Rule',
      description: 'Split one rule into multiple more specific rules',
      impact: 'high',
      preview: `Split "${ruleName2}" into two rules: one for credit 700+, one for credit 650-700`,
      affectedRules: [ruleName2],
      estimatedResult: 'Increases rule specificity and reduces overlap scenarios',
    },
    {
      id: 'fix_merge',
      type: 'merge_rules',
      title: 'Merge Rules',
      description: 'Combine similar rules to eliminate redundancy',
      impact: 'high',
      preview: `Merge "${ruleName1}" and "${ruleName2}" with unified conditions`,
      affectedRules: [ruleName1, ruleName2],
      estimatedResult: 'Simplifies rule set and eliminates conflict entirely',
    },
  ];

  const displaySuggestions = suggestions || mockSuggestions;

  const handleApplyFix = (fixId: string) => {
    setAppliedFixes([...appliedFixes, fixId]);
    if (onApplyFix) onApplyFix(fixId);
  };

  const handlePreview = (fixId: string) => {
    setSelectedFix(fixId);
    setShowPreview(true);
    if (onPreviewFix) onPreviewFix(fixId);
  };

  const handleUndo = (fixId: string) => {
    setAppliedFixes(appliedFixes.filter((id) => id !== fixId));
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'low':
        return 'bg-green-50 border-green-200';
      case 'medium':
        return 'bg-orange-50 border-orange-200';
      case 'high':
        return 'bg-red-50 border-red-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getImpactBadgeColor = (impact: string) => {
    switch (impact) {
      case 'low':
        return 'bg-green-100 text-green-800';
      case 'medium':
        return 'bg-orange-100 text-orange-800';
      case 'high':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-4">
      {/* Conflict Summary */}
      <Alert className="border-orange-200 bg-orange-50">
        <AlertCircle className="h-4 w-4 text-orange-600" />
        <AlertDescription className="text-orange-800">
          <strong>Conflict detected:</strong> {conflictDescription}
        </AlertDescription>
      </Alert>

      {/* Conflict Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Conflicting Rules</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="text-center flex-1">
              <p className="font-semibold text-gray-900">{ruleName1}</p>
              <p className="text-xs text-gray-500 mt-1">Rule 1</p>
            </div>
            <div className="flex items-center gap-2 mx-4">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              <ArrowRight className="w-4 h-4 text-gray-400" />
              <AlertCircle className="w-5 h-5 text-orange-500" />
            </div>
            <div className="text-center flex-1">
              <p className="font-semibold text-gray-900">{ruleName2}</p>
              <p className="text-xs text-gray-500 mt-1">Rule 2</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Auto-Fix Suggestions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recommended Fixes</CardTitle>
          <CardDescription>Choose a fix strategy to resolve this conflict</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {displaySuggestions.map((fix) => (
            <div
              key={fix.id}
              className={`border rounded-lg p-4 transition ${getImpactColor(fix.impact)}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-semibold text-gray-900">{fix.title}</h4>
                    <Badge className={getImpactBadgeColor(fix.impact)}>
                      {fix.impact.charAt(0).toUpperCase() + fix.impact.slice(1)} Impact
                    </Badge>
                    {appliedFixes.includes(fix.id) && (
                      <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        Applied
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-700 mb-2">{fix.description}</p>
                  <p className="text-xs text-gray-600 mb-3">
                    <strong>Affected rules:</strong> {fix.affectedRules.join(', ')}
                  </p>

                  {/* Expandable Preview */}
                  <button
                    onClick={() => setExpandedFix(expandedFix === fix.id ? null : fix.id)}
                    className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1 mb-3"
                  >
                    {expandedFix === fix.id ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Hide Details
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Show Details
                      </>
                    )}
                  </button>

                  {expandedFix === fix.id && (
                    <div className="bg-white rounded p-3 mb-3 text-xs text-gray-700 space-y-2">
                      <div>
                        <p className="font-semibold text-gray-900 mb-1">Preview:</p>
                        <p className="text-gray-600">{fix.preview}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 mb-1">Expected Result:</p>
                        <p className="text-gray-600">{fix.estimatedResult}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 ml-4">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-1"
                    onClick={() => handlePreview(fix.id)}
                  >
                    <Eye className="w-4 h-4" />
                    Preview
                  </Button>
                  {appliedFixes.includes(fix.id) ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-1 text-red-600 hover:text-red-700"
                      onClick={() => handleUndo(fix.id)}
                    >
                      <Undo2 className="w-4 h-4" />
                      Undo
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700 flex items-center gap-1"
                      onClick={() => handleApplyFix(fix.id)}
                    >
                      <Zap className="w-4 h-4" />
                      Apply
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Fix Preview</DialogTitle>
            <DialogDescription>
              Review the changes before applying this fix
            </DialogDescription>
          </DialogHeader>

          {selectedFix && displaySuggestions.find((f) => f.id === selectedFix) && (
            <Tabs defaultValue="changes" className="space-y-4">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="changes">Changes</TabsTrigger>
                <TabsTrigger value="impact">Impact Analysis</TabsTrigger>
                <TabsTrigger value="rollback">Rollback Plan</TabsTrigger>
              </TabsList>

              {/* Changes Tab */}
              <TabsContent value="changes" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Proposed Changes</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="bg-red-50 border border-red-200 rounded p-3">
                      <p className="text-xs font-semibold text-red-900 mb-2">BEFORE</p>
                      <p className="text-sm text-red-800">
                        {displaySuggestions.find((f) => f.id === selectedFix)?.affectedRules[0]}: Risk 0-50
                      </p>
                      <p className="text-sm text-red-800">
                        {displaySuggestions.find((f) => f.id === selectedFix)?.affectedRules[1]}: Risk 30-80
                      </p>
                    </div>

                    <div className="text-center">
                      <ArrowRight className="w-5 h-5 text-gray-400 mx-auto" />
                    </div>

                    <div className="bg-green-50 border border-green-200 rounded p-3">
                      <p className="text-xs font-semibold text-green-900 mb-2">AFTER</p>
                      <p className="text-sm text-green-800">
                        {displaySuggestions.find((f) => f.id === selectedFix)?.affectedRules[0]}: Risk 0-30
                      </p>
                      <p className="text-sm text-green-800">
                        {displaySuggestions.find((f) => f.id === selectedFix)?.affectedRules[1]}: Risk 31-80
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Impact Analysis Tab */}
              <TabsContent value="impact" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Impact Analysis</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Affected Applications</p>
                      <p className="text-sm text-gray-600">
                        Estimated 15-20 applications in the 30-50 risk range will be reclassified
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Approval Rate Change</p>
                      <p className="text-sm text-gray-600">
                        Approval rate may decrease by 2-3% due to stricter boundaries
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Processing Time</p>
                      <p className="text-sm text-gray-600">
                        No significant change expected
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Rollback Plan Tab */}
              <TabsContent value="rollback" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Rollback Plan</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        This change will be tracked in the audit log. You can rollback within 24 hours.
                      </AlertDescription>
                    </Alert>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Rollback Steps</p>
                      <ol className="text-sm text-gray-600 space-y-1 list-decimal list-inside">
                        <li>Go to Audit Log</li>
                        <li>Find this change</li>
                        <li>Click "Rollback"</li>
                        <li>Confirm rollback</li>
                      </ol>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}

          <div className="flex gap-2 justify-end pt-4">
            <Button variant="outline" onClick={() => setShowPreview(false)}>
              Cancel
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700">
              Apply Fix
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Applied Fixes Summary */}
      {appliedFixes.length > 0 && (
        <Card className="bg-green-50 border-green-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-green-900">
              <CheckCircle className="w-5 h-5" />
              Fixes Applied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-green-800">
              {appliedFixes.length} fix(es) applied. The conflict should be resolved. Monitor the dashboard for any new conflicts.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
