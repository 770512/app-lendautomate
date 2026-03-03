import { useState, useEffect } from 'react';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, AlertTriangle, RotateCcw, Save } from 'lucide-react';
import { useState, useEffect } from 'react';

export interface AlertThresholdSettings {
  approvalRateMin: number;
  errorRateMax: number;
  processingTimeMax: number;
  throughputMin: number;
}

const DEFAULT_THRESHOLDS: AlertThresholdSettings = {
  approvalRateMin: 75,
  errorRateMax: 5,
  processingTimeMax: 30,
  throughputMin: 100,
};

function AlertThresholdSettingsPage() {
  const [thresholds, setThresholds] = useState<AlertThresholdSettings>(DEFAULT_THRESHOLDS);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Fetch current thresholds
  const { data: currentThresholds, isLoading } = trpc.system.getAlertThresholds.useQuery();

  // Update local state when data is fetched
  useEffect(() => {
    if (currentThresholds) {
      setThresholds(currentThresholds);
    }
  }, [currentThresholds]);

  // Mutation for saving thresholds
  const saveMutation = trpc.system.updateAlertThresholds.useMutation({
    onSuccess: () => {
      setSaveSuccess(true);
      setHasChanges(false);
      setSaveError(null);
      setTimeout(() => setSaveSuccess(false), 3000);
    },
    onError: (error) => {
      setSaveError(error.message);
    },
  });

  const handleThresholdChange = (key: keyof AlertThresholdSettings, value: number) => {
    setThresholds((prev) => ({
      ...prev,
      [key]: value,
    }));
    setHasChanges(true);
    setSaveError(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveMutation.mutateAsync(thresholds);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setThresholds(DEFAULT_THRESHOLDS);
    setHasChanges(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded animate-pulse"></div>
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-gray-200 rounded animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Alert Threshold Settings</h1>
        <p className="text-gray-600 mt-1">Configure performance thresholds for rule deployment monitoring</p>
      </div>

      {/* Success Alert */}
      {saveSuccess && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">Thresholds updated successfully</AlertDescription>
        </Alert>
      )}

      {/* Error Alert */}
      {saveError && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">{saveError}</AlertDescription>
        </Alert>
      )}

      {/* Info Alert */}
      <Alert className="border-blue-200 bg-blue-50">
        <AlertTriangle className="h-4 w-4 text-blue-600" />
        <AlertDescription className="text-blue-800">
          These thresholds determine when alerts are triggered during rule deployments. Adjust based on your SLAs and operational requirements.
        </AlertDescription>
      </Alert>

      {/* Threshold Settings */}
      <div className="grid grid-cols-2 gap-6">
        {/* Approval Rate Minimum */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Minimum Approval Rate</CardTitle>
            <CardDescription>Alert when approval rate drops below this percentage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="approval-rate">Threshold: {thresholds.approvalRateMin}%</Label>
              <Slider
                id="approval-rate"
                min={0}
                max={100}
                step={5}
                value={[thresholds.approvalRateMin]}
                onValueChange={(value) => handleThresholdChange('approvalRateMin', value[0])}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Severity Indicators */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-700">Severity Levels</p>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Warning</span>
                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
                    {thresholds.approvalRateMin - 10}% - {thresholds.approvalRateMin}%
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Critical</span>
                  <Badge variant="outline" className="bg-red-50 text-red-700">
                    &lt; {thresholds.approvalRateMin - 10}%
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Error Rate Maximum */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Maximum Error Rate</CardTitle>
            <CardDescription>Alert when error rate exceeds this percentage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="error-rate">Threshold: {thresholds.errorRateMax}%</Label>
              <Slider
                id="error-rate"
                min={0}
                max={20}
                step={0.5}
                value={[thresholds.errorRateMax]}
                onValueChange={(value) => handleThresholdChange('errorRateMax', value[0])}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>0%</span>
                <span>20%</span>
              </div>
            </div>

            {/* Severity Indicators */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-700">Severity Levels</p>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Warning</span>
                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
                    {thresholds.errorRateMax}% - {thresholds.errorRateMax * 2}%
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Critical</span>
                  <Badge variant="outline" className="bg-red-50 text-red-700">
                    &gt; {thresholds.errorRateMax * 2}%
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Processing Time Maximum */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Maximum Processing Time</CardTitle>
            <CardDescription>Alert when processing time exceeds this duration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="processing-time">Threshold: {thresholds.processingTimeMax}s</Label>
              <Slider
                id="processing-time"
                min={5}
                max={120}
                step={5}
                value={[thresholds.processingTimeMax]}
                onValueChange={(value) => handleThresholdChange('processingTimeMax', value[0])}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>5s</span>
                <span>120s</span>
              </div>
            </div>

            {/* Severity Indicators */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-700">Severity Levels</p>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Warning</span>
                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
                    {thresholds.processingTimeMax}s - {Math.round(thresholds.processingTimeMax * 1.5)}s
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Critical</span>
                  <Badge variant="outline" className="bg-red-50 text-red-700">
                    &gt; {Math.round(thresholds.processingTimeMax * 1.5)}s
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Throughput Minimum */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Minimum Throughput</CardTitle>
            <CardDescription>Alert when throughput drops below this rate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="throughput">Threshold: {thresholds.throughputMin} apps/hour</Label>
              <Slider
                id="throughput"
                min={10}
                max={500}
                step={10}
                value={[thresholds.throughputMin]}
                onValueChange={(value) => handleThresholdChange('throughputMin', value[0])}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>10</span>
                <span>500</span>
              </div>
            </div>

            {/* Severity Indicators */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-700">Severity Levels</p>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Warning</span>
                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
                    {Math.round(thresholds.throughputMin * 0.5)} - {thresholds.throughputMin}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Critical</span>
                  <Badge variant="outline" className="bg-red-50 text-red-700">
                    &lt; {Math.round(thresholds.throughputMin * 0.5)}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Summary Card */}
      <Card className="bg-gradient-to-r from-gray-50 to-gray-100 border-gray-200">
        <CardHeader>
          <CardTitle className="text-base">Current Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-gray-600">Min Approval Rate</p>
              <p className="text-lg font-semibold text-gray-900 mt-1">{thresholds.approvalRateMin}%</p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Max Error Rate</p>
              <p className="text-lg font-semibold text-gray-900 mt-1">{thresholds.errorRateMax}%</p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Max Processing Time</p>
              <p className="text-lg font-semibold text-gray-900 mt-1">{thresholds.processingTimeMax}s</p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Min Throughput</p>
              <p className="text-lg font-semibold text-gray-900 mt-1">{thresholds.throughputMin}/hr</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex gap-2 justify-end">
        <Button
          variant="outline"
          onClick={handleReset}
          disabled={!hasChanges || isSaving}
          className="flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          Reset to Defaults
        </Button>
        <Button
          onClick={handleSave}
          disabled={!hasChanges || isSaving}
          className="flex items-center gap-2"
        >
          {isSaving ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save Changes
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export default AlertThresholdSettingsPage;
