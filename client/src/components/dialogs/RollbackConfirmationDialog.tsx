import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Clock, RotateCcw, CheckCircle, AlertCircle } from 'lucide-react';

export interface RollbackImpact {
  ruleId: string;
  ruleName: string;
  currentVersion: number;
  previousVersion: number;
  affectedApplications: number;
  estimatedRestoreTime: number; // in seconds
  changes: {
    field: string;
    current: string;
    previous: string;
  }[];
}

export interface RollbackConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deploymentId: string;
  deploymentName: string;
  impacts: RollbackImpact[];
  onConfirm: (deploymentId: string) => Promise<void>;
  isLoading?: boolean;
}

export function RollbackConfirmationDialog({
  open,
  onOpenChange,
  deploymentId,
  deploymentName,
  impacts,
  onConfirm,
  isLoading = false,
}: RollbackConfirmationDialogProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAffectedApplications = impacts.reduce((sum, impact) => sum + impact.affectedApplications, 0);
  const maxRestoreTime = Math.max(...impacts.map((i) => i.estimatedRestoreTime));
  const totalRulesAffected = impacts.length;

  const handleConfirm = async () => {
    try {
      setError(null);
      await onConfirm(deploymentId);
      setConfirmed(false);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback failed');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <DialogTitle>Confirm Deployment Rollback</DialogTitle>
          </div>
          <DialogDescription>
            Review the impact of rolling back deployment "{deploymentName}"
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Warning Alert */}
          <Alert className="border-red-200 bg-red-50">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              Rolling back will revert all rules to their previous versions. This action cannot be undone
              immediately and may affect active loan applications.
            </AlertDescription>
          </Alert>

          {/* Impact Summary */}
          <div className="grid grid-cols-3 gap-4">
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-blue-600">{totalRulesAffected}</p>
                  <p className="text-sm text-gray-600 mt-1">Rules Affected</p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-orange-50 border-orange-200">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-orange-600">{totalAffectedApplications}</p>
                  <p className="text-sm text-gray-600 mt-1">Applications Impacted</p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-purple-50 border-purple-200">
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Clock className="w-4 h-4 text-purple-600" />
                    <p className="text-3xl font-bold text-purple-600">{Math.ceil(maxRestoreTime / 60)}m</p>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">Est. Restore Time</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Error Display */}
          {error && (
            <Alert className="border-red-200 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">{error}</AlertDescription>
            </Alert>
          )}

          {/* Detailed Impact Tabs */}
          <Tabs defaultValue="changes" className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="changes">Rule Changes</TabsTrigger>
              <TabsTrigger value="timeline">Rollback Timeline</TabsTrigger>
            </TabsList>

            {/* Changes Tab */}
            <TabsContent value="changes" className="space-y-4">
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {impacts.map((impact) => (
                  <Card key={impact.ruleId} className="border-gray-200">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-base">{impact.ruleName}</CardTitle>
                          <CardDescription className="text-xs">
                            v{impact.currentVersion} → v{impact.previousVersion}
                          </CardDescription>
                        </div>
                        <Badge variant="outline" className="ml-2">
                          {impact.affectedApplications} apps
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {impact.changes.slice(0, 3).map((change, idx) => (
                        <div key={idx} className="text-sm space-y-1">
                          <p className="font-medium text-gray-700">{change.field}</p>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="bg-red-50 p-2 rounded border border-red-200">
                              <p className="text-red-600 font-mono">{change.current}</p>
                            </div>
                            <div className="bg-green-50 p-2 rounded border border-green-200">
                              <p className="text-green-600 font-mono">{change.previous}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                      {impact.changes.length > 3 && (
                        <p className="text-xs text-gray-500 mt-2">
                          +{impact.changes.length - 3} more changes
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* Timeline Tab */}
            <TabsContent value="timeline" className="space-y-4">
              <Card className="bg-gray-50">
                <CardHeader>
                  <CardTitle className="text-base">Estimated Rollback Timeline</CardTitle>
                  <CardDescription>Step-by-step rollback process</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Step 1 */}
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold">
                        1
                      </div>
                      <div className="w-0.5 h-16 bg-gray-300 mt-2"></div>
                    </div>
                    <div className="pb-4">
                      <p className="font-semibold text-gray-900">Validation</p>
                      <p className="text-sm text-gray-600">Verify all rules and dependencies</p>
                      <p className="text-xs text-gray-500 mt-1">~30 seconds</p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold">
                        2
                      </div>
                      <div className="w-0.5 h-16 bg-gray-300 mt-2"></div>
                    </div>
                    <div className="pb-4">
                      <p className="font-semibold text-gray-900">Revert Rules</p>
                      <p className="text-sm text-gray-600">Restore {totalRulesAffected} rules to previous version</p>
                      <p className="text-xs text-gray-500 mt-1">~{Math.ceil(maxRestoreTime / 60)} minutes</p>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold">
                        3
                      </div>
                      <div className="w-0.5 h-16 bg-gray-300 mt-2"></div>
                    </div>
                    <div className="pb-4">
                      <p className="font-semibold text-gray-900">Re-evaluate Applications</p>
                      <p className="text-sm text-gray-600">Re-run decisions on {totalAffectedApplications} applications</p>
                      <p className="text-xs text-gray-500 mt-1">~5 minutes</p>
                    </div>
                  </div>

                  {/* Step 4 */}
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center">
                        <CheckCircle className="w-5 h-5" />
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">Complete</p>
                      <p className="text-sm text-gray-600">Rollback finished and verified</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Alert className="bg-blue-50 border-blue-200">
                <AlertCircle className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800 text-sm">
                  During rollback, new applications will be processed with the previous rule set. Existing
                  decisions will not be automatically changed.
                </AlertDescription>
              </Alert>
            </TabsContent>
          </Tabs>

          {/* Confirmation Checkbox */}
          <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <input
              type="checkbox"
              id="confirm-rollback"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-1 w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
            />
            <label htmlFor="confirm-rollback" className="text-sm text-gray-700">
              I understand the impact and want to proceed with the rollback. This action will revert all rules
              to their previous versions.
            </label>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!confirmed || isLoading}
            className="flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Rolling back...
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                Confirm Rollback
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
