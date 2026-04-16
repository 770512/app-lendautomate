import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertCircle,
  CheckCircle,
  Clock,
  Mail,
  Settings,
  Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function AdminAlertConfiguration() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  // Queries
  const thresholdsQuery = (trpc as any).alerts.getThresholds.useQuery();
  const suppressionsQuery = (trpc as any).alerts.listSuppressions.useQuery();
  const statsQuery = (trpc as any).alerts.getStats.useQuery();

  // Mutations
  const updateThresholdsMutation = (trpc as any).alerts.updateThresholds.useMutation();
  const createSuppressionMutation = (trpc as any).alerts.createSuppression.useMutation();
  const cancelSuppressionMutation = (trpc as any).alerts.cancelSuppression.useMutation();

  // Form state
  const [formData, setFormData] = useState({
    cacheHitRateMin: "80",
    cacheHitRateEnabled: true,
    responseTimeP95Max: 500,
    responseTimeP99Max: 1000,
    responseTimeEnabled: true,
    slowRequestsMax: 10,
    slowRequestsEnabled: true,
    alertCooldownMinutes: 60,
    emailRecipients: "",
    enableEmailNotifications: false,
  });

  const [suppressionForm, setSupppressionForm] = useState({
    alertType: "cache_hit_rate_low" as const,
    durationMinutes: 60,
    reason: "",
  });

  // Initialize form with fetched data
  useEffect(() => {
    if (thresholdsQuery.data) {
      setFormData({
        cacheHitRateMin: thresholdsQuery.data.cacheHitRateMin.toString(),
        cacheHitRateEnabled: thresholdsQuery.data.cacheHitRateEnabled,
        responseTimeP95Max: thresholdsQuery.data.responseTimeP95Max,
        responseTimeP99Max: thresholdsQuery.data.responseTimeP99Max,
        responseTimeEnabled: thresholdsQuery.data.responseTimeEnabled,
        slowRequestsMax: thresholdsQuery.data.slowRequestsMax,
        slowRequestsEnabled: thresholdsQuery.data.slowRequestsEnabled,
        alertCooldownMinutes: thresholdsQuery.data.alertCooldownMinutes,
        emailRecipients: thresholdsQuery.data.emailRecipients,
        enableEmailNotifications: thresholdsQuery.data.enableEmailNotifications,
      });
    }
  }, [thresholdsQuery.data]);

  const handleSaveThresholds = async () => {
    setIsLoading(true);
    try {
      await updateThresholdsMutation.mutateAsync({
        cacheHitRateMin: formData.cacheHitRateMin,
        cacheHitRateEnabled: formData.cacheHitRateEnabled,
        responseTimeP95Max: formData.responseTimeP95Max,
        responseTimeP99Max: formData.responseTimeP99Max,
        responseTimeEnabled: formData.responseTimeEnabled,
        slowRequestsMax: formData.slowRequestsMax,
        slowRequestsEnabled: formData.slowRequestsEnabled,
        alertCooldownMinutes: formData.alertCooldownMinutes,
        emailRecipients: formData.emailRecipients,
        enableEmailNotifications: formData.enableEmailNotifications,
      });

      toast({
        title: "Success",
        description: "Alert thresholds updated successfully",
      });

      thresholdsQuery.refetch();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update alert thresholds",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSuppression = async () => {
    try {
      await createSuppressionMutation.mutateAsync({
        alertType: suppressionForm.alertType,
        durationMinutes: suppressionForm.durationMinutes,
        reason: suppressionForm.reason,
      });

      toast({
        title: "Success",
        description: "Alert suppression created",
      });

      setSupppressionForm({
        alertType: "cache_hit_rate_low",
        durationMinutes: 60,
        reason: "",
      });

      suppressionsQuery.refetch();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create suppression",
        variant: "destructive",
      });
    }
  };

  const handleCancelSuppression = async (suppressionId: number) => {
    try {
      await cancelSuppressionMutation.mutateAsync({ suppressionId });

      toast({
        title: "Success",
        description: "Suppression cancelled",
      });

      suppressionsQuery.refetch();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to cancel suppression",
        variant: "destructive",
      });
    }
  };

  if (thresholdsQuery.isLoading) {
    return <div className="text-center py-8">Loading configuration...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Alert Configuration</h1>
        <p className="text-muted-foreground">
          Configure alert thresholds and notification settings
        </p>
      </div>

      <Tabs defaultValue="thresholds" className="space-y-4">
        <TabsList>
          <TabsTrigger value="thresholds">Thresholds</TabsTrigger>
          <TabsTrigger value="suppressions">Suppressions</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        {/* Thresholds Tab */}
        <TabsContent value="thresholds" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Cache Hit Rate */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Cache Hit Rate
                </CardTitle>
                <CardDescription>Minimum acceptable cache hit rate</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="cacheHitRateMin">Minimum Hit Rate (%)</Label>
                  <Input
                    id="cacheHitRateMin"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={formData.cacheHitRateMin}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        cacheHitRateMin: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="cacheHitRateEnabled">Enable Alerts</Label>
                  <Switch
                    id="cacheHitRateEnabled"
                    checked={formData.cacheHitRateEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        cacheHitRateEnabled: checked,
                      })
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* Response Time */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Response Time
                </CardTitle>
                <CardDescription>Maximum acceptable response times</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="responseTimeP95Max">P95 Max (ms)</Label>
                  <Input
                    id="responseTimeP95Max"
                    type="number"
                    min="0"
                    step="10"
                    value={formData.responseTimeP95Max}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        responseTimeP95Max: parseInt(e.target.value),
                      })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="responseTimeP99Max">P99 Max (ms)</Label>
                  <Input
                    id="responseTimeP99Max"
                    type="number"
                    min="0"
                    step="10"
                    value={formData.responseTimeP99Max}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        responseTimeP99Max: parseInt(e.target.value),
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="responseTimeEnabled">Enable Alerts</Label>
                  <Switch
                    id="responseTimeEnabled"
                    checked={formData.responseTimeEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        responseTimeEnabled: checked,
                      })
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* Slow Requests */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  Slow Requests
                </CardTitle>
                <CardDescription>
                  Requests exceeding 1 second threshold
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="slowRequestsMax">Maximum Count</Label>
                  <Input
                    id="slowRequestsMax"
                    type="number"
                    min="0"
                    step="1"
                    value={formData.slowRequestsMax}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        slowRequestsMax: parseInt(e.target.value),
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="slowRequestsEnabled">Enable Alerts</Label>
                  <Switch
                    id="slowRequestsEnabled"
                    checked={formData.slowRequestsEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        slowRequestsEnabled: checked,
                      })
                    }
                  />
                </div>
              </CardContent>
            </Card>

            {/* Alert Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Alert Settings
                </CardTitle>
                <CardDescription>General alert configuration</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="alertCooldownMinutes">
                    Cooldown Period (minutes)
                  </Label>
                  <Input
                    id="alertCooldownMinutes"
                    type="number"
                    min="1"
                    step="1"
                    value={formData.alertCooldownMinutes}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        alertCooldownMinutes: parseInt(e.target.value),
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Minimum time between alerts of same type
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Email Configuration */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email Notifications
              </CardTitle>
              <CardDescription>Configure email alert recipients</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="emailRecipients">Email Recipients</Label>
                <Input
                  id="emailRecipients"
                  type="text"
                  placeholder="admin@example.com, ops@example.com"
                  value={formData.emailRecipients}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      emailRecipients: e.target.value,
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Comma-separated list of email addresses
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="enableEmailNotifications">
                    Enable Email Notifications
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Send alerts via email to configured recipients
                  </p>
                </div>
                <Switch
                  id="enableEmailNotifications"
                  checked={formData.enableEmailNotifications}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      enableEmailNotifications: checked,
                    })
                  }
                />
              </div>
            </CardContent>
          </Card>

          {/* Save Button */}
          <Button
            onClick={handleSaveThresholds}
            disabled={isLoading}
            size="lg"
            className="w-full"
          >
            {isLoading ? "Saving..." : "Save Configuration"}
          </Button>
        </TabsContent>

        {/* Suppressions Tab */}
        <TabsContent value="suppressions" className="space-y-4">
          {/* Create Suppression */}
          <Card>
            <CardHeader>
              <CardTitle>Create Alert Suppression</CardTitle>
              <CardDescription>
                Temporarily disable alerts during maintenance
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="alertType">Alert Type</Label>
                  <select
                    id="alertType"
                    className="w-full px-3 py-2 border rounded-md"
                    value={suppressionForm.alertType}
                    onChange={(e) =>
                      setSupppressionForm({
                        ...suppressionForm,
                        alertType: e.target.value as any,
                      })
                    }
                  >
                    <option value="cache_hit_rate_low">Cache Hit Rate Low</option>
                    <option value="response_time_high">Response Time High</option>
                    <option value="slow_requests_high">Slow Requests High</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="durationMinutes">Duration (minutes)</Label>
                  <Input
                    id="durationMinutes"
                    type="number"
                    min="1"
                    step="1"
                    value={suppressionForm.durationMinutes}
                    onChange={(e) =>
                      setSupppressionForm({
                        ...suppressionForm,
                        durationMinutes: parseInt(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Reason (optional)</Label>
                <Input
                  id="reason"
                  type="text"
                  placeholder="e.g., Scheduled cache maintenance"
                  value={suppressionForm.reason}
                  onChange={(e) =>
                    setSupppressionForm({
                      ...suppressionForm,
                      reason: e.target.value,
                    })
                  }
                />
              </div>

              <Button
                onClick={handleCreateSuppression}
                className="w-full"
              >
                Create Suppression
              </Button>
            </CardContent>
          </Card>

          {/* Active Suppressions */}
          {suppressionsQuery.data && suppressionsQuery.data.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Active Suppressions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {suppressionsQuery.data.map((suppression: any) => (
                    <div
                      key={suppression.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">
                          {suppression.alertType.replace(/_/g, " ").toUpperCase()}
                        </p>
                        {suppression.reason && (
                          <p className="text-sm text-muted-foreground">
                            {suppression.reason}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Until {new Date(suppression.endTime).toLocaleString()}
                        </p>
                      </div>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleCancelSuppression(suppression.id)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>No active suppressions</AlertDescription>
            </Alert>
          )}
        </TabsContent>

        {/* Statistics Tab */}
        <TabsContent value="stats" className="space-y-4">
          {statsQuery.data && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Alerts (24h)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {statsQuery.data.totalAlerts}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Critical Alerts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">
                    {statsQuery.data.criticalAlerts}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Warning Alerts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">
                    {statsQuery.data.warningAlerts}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Emails Sent
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {statsQuery.data.sentNotifications}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Failed Emails
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">
                    {statsQuery.data.failedNotifications}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">
                    Pending Emails
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {statsQuery.data.pendingNotifications}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
