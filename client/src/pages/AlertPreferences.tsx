import { useEffect, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const ALERT_TYPES = [
  { value: "error_rate", label: "Error Rate" },
  { value: "response_time", label: "Response Time" },
  { value: "sync_failed", label: "Sync Failed" },
  { value: "rate_limit", label: "Rate Limit" },
  { value: "api_degradation", label: "API Degradation" },
  { value: "integration_error", label: "Integration Error" },
  { value: "database_error", label: "Database Error" },
  { value: "payment_failed", label: "Payment Failed" },
  { value: "compliance_issue", label: "Compliance Issue" },
  { value: "security_alert", label: "Security Alert" },
];

const SEVERITY_LEVELS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

export function AlertPreferences() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // Queries
  const { data: preferences, isLoading: prefsLoading } = trpc.alerts.getPreferences.useQuery();

  // Mutations
  const updatePrefsMutation = trpc.alerts.updatePreferences.useMutation();

  // Local state
  const [enabledAlertTypes, setEnabledAlertTypes] = useState<string[]>([]);
  const [enabledSeverities, setEnabledSeverities] = useState<string[]>([]);
  const [inAppNotifications, setInAppNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [slackNotifications, setSlackNotifications] = useState(false);
  const [slackWebhookUrl, setSlackWebhookUrl] = useState("");
  const [digestFrequency, setDigestFrequency] = useState<"off" | "daily" | "weekly">("daily");
  const [quietHoursStart, setQuietHoursStart] = useState("22:00");
  const [quietHoursEnd, setQuietHoursEnd] = useState("08:00");
  const [quietHoursTimezone, setQuietHoursTimezone] = useState("UTC");
  const [dndEnabled, setDndEnabled] = useState(false);
  const [dndHours, setDndHours] = useState(1);

  // Load preferences
  useEffect(() => {
    if (preferences) {
      setEnabledAlertTypes(JSON.parse(preferences.enabledAlertTypes));
      setEnabledSeverities(JSON.parse(preferences.enabledSeverities));
      setInAppNotifications(preferences.inAppNotifications);
      setEmailNotifications(preferences.emailNotifications);
      setSlackNotifications(preferences.slackNotifications);
      setSlackWebhookUrl(preferences.slackWebhookUrl || "");
      setDigestFrequency(preferences.digestFrequency as "off" | "daily" | "weekly");
      setQuietHoursStart(preferences.quietHoursStart || "22:00");
      setQuietHoursEnd(preferences.quietHoursEnd || "08:00");
      setQuietHoursTimezone(preferences.quietHoursTimezone || "UTC");
      setDndEnabled(preferences.dndEnabled || false);
    }
  }, [preferences]);

  // Handle alert type toggle
  const toggleAlertType = (type: string) => {
    setEnabledAlertTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  // Handle severity toggle
  const toggleSeverity = (severity: string) => {
    setEnabledSeverities((prev) =>
      prev.includes(severity)
        ? prev.filter((s) => s !== severity)
        : [...prev, severity]
    );
  };

  // Save preferences
  const handleSave = async () => {
    try {
      setIsLoading(true);

      const dndUntil = dndEnabled ? new Date(Date.now() + dndHours * 60 * 60 * 1000) : undefined;

      await updatePrefsMutation.mutateAsync({
        enabledAlertTypes,
        enabledSeverities: enabledSeverities as any,
        inAppNotifications,
        emailNotifications,
        slackNotifications,
        slackWebhookUrl: slackNotifications ? slackWebhookUrl : undefined,
        digestFrequency,
        quietHoursStart,
        quietHoursEnd,
        quietHoursTimezone,
        dndEnabled,
        dndUntil,
      });

      toast.success("Alert preferences saved successfully");
    } catch (error) {
      toast.error("Failed to save preferences");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  if (prefsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Alert Preferences</h1>
        <p className="text-muted-foreground mt-2">
          Customize how and when you receive alerts
        </p>
      </div>

      <Tabs defaultValue="alerts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="alerts">Alert Types</TabsTrigger>
          <TabsTrigger value="channels">Notification Channels</TabsTrigger>
          <TabsTrigger value="schedule">Schedule & Quiet Hours</TabsTrigger>
        </TabsList>

        {/* Alert Types Tab */}
        <TabsContent value="alerts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Alert Types</CardTitle>
              <CardDescription>
                Select which types of alerts you want to receive
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-semibold mb-3">Alert Types</h3>
                <div className="grid grid-cols-2 gap-4">
                  {ALERT_TYPES.map((type) => (
                    <div key={type.value} className="flex items-center space-x-2">
                      <Checkbox
                        id={type.value}
                        checked={enabledAlertTypes.includes(type.value)}
                        onCheckedChange={() => toggleAlertType(type.value)}
                      />
                      <Label htmlFor={type.value} className="cursor-pointer">
                        {type.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="font-semibold mb-3">Minimum Severity Level</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Only receive alerts with this severity or higher
                </p>
                <div className="grid grid-cols-2 gap-4">
                  {SEVERITY_LEVELS.map((level) => (
                    <div key={level.value} className="flex items-center space-x-2">
                      <Checkbox
                        id={`severity-${level.value}`}
                        checked={enabledSeverities.includes(level.value)}
                        onCheckedChange={() => toggleSeverity(level.value)}
                      />
                      <Label htmlFor={`severity-${level.value}`} className="cursor-pointer">
                        {level.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Channels Tab */}
        <TabsContent value="channels" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Notification Channels</CardTitle>
              <CardDescription>
                Choose how you want to be notified
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* In-App Notifications */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">In-App Notifications</h3>
                  <p className="text-sm text-muted-foreground">
                    Receive alerts in your notification center
                  </p>
                </div>
                <Checkbox
                  checked={inAppNotifications}
                  onCheckedChange={setInAppNotifications}
                />
              </div>

              <div className="border-t pt-6" />

              {/* Email Notifications */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Email Notifications</h3>
                  <p className="text-sm text-muted-foreground">
                    Receive alerts via email
                  </p>
                </div>
                <Checkbox
                  checked={emailNotifications}
                  onCheckedChange={setEmailNotifications}
                />
              </div>

              <div className="border-t pt-6" />

              {/* Slack Notifications */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Slack Notifications</h3>
                    <p className="text-sm text-muted-foreground">
                      Send alerts to a Slack channel
                    </p>
                  </div>
                  <Checkbox
                    checked={slackNotifications}
                    onCheckedChange={setSlackNotifications}
                  />
                </div>

                {slackNotifications && (
                  <div className="ml-0 space-y-2">
                    <Label htmlFor="slack-webhook">Slack Webhook URL</Label>
                    <Input
                      id="slack-webhook"
                      type="url"
                      placeholder="https://hooks.slack.com/services/..."
                      value={slackWebhookUrl}
                      onChange={(e) => setSlackWebhookUrl(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Get your webhook URL from Slack App settings
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t pt-6" />

              {/* Digest Frequency */}
              <div className="space-y-3">
                <h3 className="font-semibold">Digest Frequency</h3>
                <p className="text-sm text-muted-foreground">
                  How often to receive email digests of alerts
                </p>
                <Select value={digestFrequency} onValueChange={(value: any) => setDigestFrequency(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="off">Off</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Schedule & Quiet Hours Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Quiet Hours & Do-Not-Disturb</CardTitle>
              <CardDescription>
                Control when you receive alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Quiet Hours */}
              <div className="space-y-4">
                <h3 className="font-semibold">Quiet Hours</h3>
                <p className="text-sm text-muted-foreground">
                  Suppress alerts during these hours
                </p>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="quiet-start">Start Time</Label>
                    <Input
                      id="quiet-start"
                      type="time"
                      value={quietHoursStart}
                      onChange={(e) => setQuietHoursStart(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="quiet-end">End Time</Label>
                    <Input
                      id="quiet-end"
                      type="time"
                      value={quietHoursEnd}
                      onChange={(e) => setQuietHoursEnd(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="timezone">Timezone</Label>
                    <Select value={quietHoursTimezone} onValueChange={setQuietHoursTimezone}>
                      <SelectTrigger id="timezone">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">Eastern Time</SelectItem>
                        <SelectItem value="America/Chicago">Central Time</SelectItem>
                        <SelectItem value="America/Denver">Mountain Time</SelectItem>
                        <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                        <SelectItem value="Europe/London">London</SelectItem>
                        <SelectItem value="Europe/Paris">Paris</SelectItem>
                        <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                        <SelectItem value="Asia/Shanghai">Shanghai</SelectItem>
                        <SelectItem value="Asia/Hong_Kong">Hong Kong</SelectItem>
                        <SelectItem value="Australia/Sydney">Sydney</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="border-t pt-6" />

              {/* Do-Not-Disturb */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Do-Not-Disturb</h3>
                    <p className="text-sm text-muted-foreground">
                      Temporarily suppress all alerts
                    </p>
                  </div>
                  <Checkbox
                    checked={dndEnabled}
                    onCheckedChange={setDndEnabled}
                  />
                </div>

                {dndEnabled && (
                  <div className="space-y-2">
                    <Label htmlFor="dnd-hours">Duration (hours)</Label>
                    <Input
                      id="dnd-hours"
                      type="number"
                      min="1"
                      max="72"
                      value={dndHours}
                      onChange={(e) => setDndHours(parseInt(e.target.value))}
                    />
                    <p className="text-xs text-muted-foreground">
                      Alerts will resume after {dndHours} hour(s)
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={isLoading || updatePrefsMutation.isPending}
          size="lg"
        >
          {isLoading || updatePrefsMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Preferences"
          )}
        </Button>
      </div>
    </div>
  );
}
