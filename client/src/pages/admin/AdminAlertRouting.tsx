import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Mail, Slack, Bell, Trash2, Plus, Check } from "lucide-react";
import { toast } from "sonner";

export default function AdminAlertRouting() {
  const [activeTab, setActiveTab] = useState("email");
  const [emailRecipients, setEmailRecipients] = useState<string>("");
  const [slackWebhook, setSlackWebhook] = useState<string>("");
  const [pagerDutyKey, setPagerDutyKey] = useState<string>("");
  const [teamsWebhook, setTeamsWebhook] = useState<string>("");
  const [routingRules, setRoutingRules] = useState<Array<{
    id: string;
    severity: "info" | "warning" | "critical";
    channel: "email" | "slack" | "pagerduty" | "teams";
    enabled: boolean;
  }>>([
    { id: "1", severity: "critical", channel: "pagerduty", enabled: true },
    { id: "2", severity: "warning", channel: "slack", enabled: true },
    { id: "3", severity: "info", channel: "email", enabled: true },
  ]);

  const handleSaveEmailConfig = () => {
    if (!emailRecipients.trim()) {
      toast.error("Please enter at least one email address");
      return;
    }
    toast.success("Email recipients updated successfully");
  };

  const handleSaveSlackConfig = () => {
    if (!slackWebhook.trim()) {
      toast.error("Please enter a valid Slack webhook URL");
      return;
    }
    toast.success("Slack webhook configured successfully");
  };

  const handleSavePagerDutyConfig = () => {
    if (!pagerDutyKey.trim()) {
      toast.error("Please enter a valid PagerDuty integration key");
      return;
    }
    toast.success("PagerDuty integration configured successfully");
  };

  const handleSaveTeamsConfig = () => {
    if (!teamsWebhook.trim()) {
      toast.error("Please enter a valid Teams webhook URL");
      return;
    }
    toast.success("Teams webhook configured successfully");
  };

  const toggleRoutingRule = (id: string) => {
    setRoutingRules(
      routingRules.map((rule) =>
        rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
      )
    );
  };

  const deleteRoutingRule = (id: string) => {
    setRoutingRules(routingRules.filter((rule) => rule.id !== id));
    toast.success("Routing rule deleted");
  };

  const addRoutingRule = () => {
    const newRule = {
      id: Date.now().toString(),
      severity: "warning" as const,
      channel: "email" as const,
      enabled: true,
    };
    setRoutingRules([...routingRules, newRule]);
  };

  const getSeverityColor = (severity: string) => {
    if (severity === "critical") return "destructive";
    if (severity === "warning") return "secondary";
    return "default";
  };

  const getChannelIcon = (channel: string) => {
    if (channel === "email") return <Mail className="w-4 h-4" />;
    if (channel === "slack") return <Slack className="w-4 h-4" />;
    if (channel === "pagerduty") return <Bell className="w-4 h-4" />;
    return <AlertCircle className="w-4 h-4" />;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Alert Routing Configuration</h1>
        <p className="text-muted-foreground mt-2">
          Configure how alerts are routed to different channels based on severity
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="email">Email</TabsTrigger>
          <TabsTrigger value="slack">Slack</TabsTrigger>
          <TabsTrigger value="pagerduty">PagerDuty</TabsTrigger>
          <TabsTrigger value="teams">Teams</TabsTrigger>
          <TabsTrigger value="rules">Routing Rules</TabsTrigger>
        </TabsList>

        {/* Email Configuration */}
        <TabsContent value="email" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Email Recipients
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="email-recipients">Email Addresses (comma-separated)</Label>
                <Input
                  id="email-recipients"
                  placeholder="admin@example.com, ops@example.com"
                  value={emailRecipients}
                  onChange={(e) => setEmailRecipients(e.target.value)}
                  className="mt-2"
                />
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  Email alerts will be sent to all configured recipients for info and warning level alerts.
                </p>
              </div>
              <Button onClick={handleSaveEmailConfig} className="w-full">
                <Check className="w-4 h-4 mr-2" />
                Save Email Configuration
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Slack Configuration */}
        <TabsContent value="slack" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Slack className="w-5 h-5" />
                Slack Webhook
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="slack-webhook">Webhook URL</Label>
                <Input
                  id="slack-webhook"
                  type="password"
                  placeholder="https://hooks.slack.com/services/..."
                  value={slackWebhook}
                  onChange={(e) => setSlackWebhook(e.target.value)}
                  className="mt-2"
                />
              </div>
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                <p className="text-sm text-purple-800">
                  Slack notifications will be sent for warning and critical level alerts. Get your webhook URL from Slack's app settings.
                </p>
              </div>
              <Button onClick={handleSaveSlackConfig} className="w-full">
                <Check className="w-4 h-4 mr-2" />
                Save Slack Configuration
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PagerDuty Configuration */}
        <TabsContent value="pagerduty" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                PagerDuty Integration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="pagerduty-key">Integration Key</Label>
                <Input
                  id="pagerduty-key"
                  type="password"
                  placeholder="Your PagerDuty integration key"
                  value={pagerDutyKey}
                  onChange={(e) => setPagerDutyKey(e.target.value)}
                  className="mt-2"
                />
              </div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-sm text-red-800">
                  Critical level alerts will trigger PagerDuty incidents for on-call engineers. Get your integration key from PagerDuty's settings.
                </p>
              </div>
              <Button onClick={handleSavePagerDutyConfig} className="w-full">
                <Check className="w-4 h-4 mr-2" />
                Save PagerDuty Configuration
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Teams Configuration */}
        <TabsContent value="teams" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                Microsoft Teams Webhook
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="teams-webhook">Webhook URL</Label>
                <Input
                  id="teams-webhook"
                  type="password"
                  placeholder="https://outlook.webhook.office.com/webhookb2/..."
                  value={teamsWebhook}
                  onChange={(e) => setTeamsWebhook(e.target.value)}
                  className="mt-2"
                />
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  Teams notifications will be sent for warning and critical level alerts. Get your webhook URL from Teams' connector settings.
                </p>
              </div>
              <Button onClick={handleSaveTeamsConfig} className="w-full">
                <Check className="w-4 h-4 mr-2" />
                Save Teams Configuration
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Routing Rules */}
        <TabsContent value="rules" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Alert Routing Rules</CardTitle>
              <Button onClick={addRoutingRule} size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Rule
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {routingRules.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No routing rules configured. Click "Add Rule" to create one.
                </div>
              ) : (
                routingRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {getChannelIcon(rule.channel)}
                      <div>
                        <p className="font-medium capitalize">{rule.severity} → {rule.channel}</p>
                        <p className="text-sm text-muted-foreground">
                          {rule.enabled ? "Enabled" : "Disabled"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getSeverityColor(rule.severity)}>
                        {rule.severity}
                      </Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleRoutingRule(rule.id)}
                      >
                        {rule.enabled ? "Disable" : "Enable"}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteRoutingRule(rule.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
