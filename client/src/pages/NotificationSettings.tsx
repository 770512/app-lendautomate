import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bell, Mail, MessageSquare, Smartphone, Clock, AlertCircle, BookOpen, CheckCircle2, XCircle } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { NotificationSoundPreferences } from "@/components/NotificationSoundPreferences";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function NotificationSettings() {
  const helpTemplate = useHelpTemplate('notifications');
  const [digestFrequency, setDigestFrequency] = useState<"daily" | "weekly" | "disabled">("disabled");
  const [hmdaEmailFrequency, setHmdaEmailFrequency] = useState<"daily" | "weekly" | "off">("off");
  const [isSaving, setIsSaving] = useState(false);
  const utils = trpc.useUtils();

  // Fetch current preferences
  const { data: preferences, isLoading } = trpc.notificationCenter.getNotificationPreferences.useQuery();

  // Fetch digest email preference
  const { data: digestPrefs, isLoading: digestLoading } = trpc.helpAnalytics.getDigestPreferences.useQuery();

  // Re-subscribe mutation
  const resubMutation = trpc.helpAnalytics.resubscribeDigest.useMutation({
    onSuccess: (data) => {
      utils.helpAnalytics.getDigestPreferences.invalidate();
      toast.success(data.message ?? "Re-subscribed to weekly digest emails.");
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to re-subscribe. Please try again.");
    },
  });

  // Send digest now mutation (Batch 65)
  const sendDigestNowMutation = trpc.hmda.sendDigestNow.useMutation({
    onSuccess: (data) => {
      toast.success(`HMDA digest sent to ${data.email}`);
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to send digest");
    },
  });

  // Update preferences mutation
  const updatePrefsMutation = trpc.notificationCenter.updateNotificationPreferences.useMutation({
    onSuccess: () => {
      toast.success("Notification preferences updated successfully");
      setIsSaving(false);
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update preferences");
      setIsSaving(false);
    },
  });

  // Sync hmdaEmailFrequency from fetched preferences
  useEffect(() => {
    if (preferences?.hmdaEmailFrequency) {
      setHmdaEmailFrequency(preferences.hmdaEmailFrequency as "daily" | "weekly" | "off");
    }
  }, [preferences?.hmdaEmailFrequency]);

  const handleSavePreferences = async () => {
    setIsSaving(true);
    updatePrefsMutation.mutate({
      digestFrequency,
      hmdaEmailFrequency,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6"><div className="animate-pulse space-y-4">
          <div className="h-10 bg-muted rounded-lg w-1/3"></div>
          <div className="h-64 bg-muted rounded-lg"></div>
        </div>
      </div>
    );
  }

  const digestEnabled = digestPrefs?.digestEmailEnabled ?? true;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold tracking-tight">Notification Settings</h1>
          <PageHelpButton />
        </div>
        <p className="text-muted-foreground mt-2">
          Manage how and when you receive notifications from Lend Automate
        </p>
      </div>

      {/* Weekly Tutorial Digest */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Weekly Tutorial Digest
          </CardTitle>
          <CardDescription>
            A curated weekly email summarising the most-requested tutorial topics across the platform — sent every Monday at 9:00 AM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {digestLoading ? (
            <div className="h-16 bg-muted rounded-lg animate-pulse" />
          ) : digestEnabled ? (
            <div className="flex items-center justify-between p-4 border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 rounded-lg">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <div>
                  <p className="font-medium text-emerald-900 dark:text-emerald-200">Subscribed</p>
                  <p className="text-sm text-emerald-700 dark:text-emerald-400">
                    You will receive the weekly tutorial digest every Monday morning.
                  </p>
                </div>
              </div>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium px-2 py-1 bg-emerald-100 dark:bg-emerald-900/50 rounded-full">
                Active
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/30 rounded-lg">
              <div className="flex items-center gap-3">
                <XCircle className="w-5 h-5 text-slate-400 flex-shrink-0" />
                <div>
                  <p className="font-medium text-slate-700 dark:text-slate-300">Unsubscribed</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    You have opted out of the weekly tutorial digest. Re-enable it below to start receiving it again.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => resubMutation.mutate()}
                disabled={resubMutation.isPending}
                className="ml-4 flex-shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {resubMutation.isPending ? "Re-subscribing…" : "Re-enable digest"}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-3">
            To unsubscribe, click the "Unsubscribe" link at the bottom of any digest email you receive.
          </p>
        </CardContent>
      </Card>

      {/* Notification Channels */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Notification Channels
          </CardTitle>
          <CardDescription>
            Choose which channels you want to receive notifications through
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* In-App Notifications */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <MessageSquare className="w-5 h-5 text-blue-500" />
              <div>
                <p className="font-medium">In-App Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive notifications within the application
                </p>
              </div>
            </div>
            <Switch defaultChecked={preferences?.channels.inApp.enabled} disabled />
          </div>

          {/* Email Notifications */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-green-500" />
              <div>
                <p className="font-medium">Email Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive notifications via email
                </p>
              </div>
            </div>
            <Switch defaultChecked={preferences?.channels.email.enabled} disabled />
          </div>

          {/* SMS Notifications */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-purple-500" />
              <div>
                <p className="font-medium">SMS Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive notifications via text message
                </p>
              </div>
            </div>
            <Switch defaultChecked={preferences?.channels.sms.enabled} disabled />
          </div>

          {/* Push Notifications */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-orange-500" />
              <div>
                <p className="font-medium">Push Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive browser push notifications
                </p>
              </div>
            </div>
            <Switch defaultChecked={preferences?.channels.push.enabled} disabled />
          </div>
        </CardContent>
      </Card>

      {/* Notification Frequency */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Notification Frequency
          </CardTitle>
          <CardDescription>
            Control how often you receive digest notifications
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="digest-frequency">Email Digest Frequency</Label>
            <Select value={digestFrequency} onValueChange={(value: any) => setDigestFrequency(value)}>
              <SelectTrigger id="digest-frequency">
                <SelectValue placeholder="Select frequency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="immediate">Immediate</SelectItem>
                <SelectItem value="daily">Daily Digest</SelectItem>
                <SelectItem value="weekly">Weekly Digest</SelectItem>
                <SelectItem value="disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {digestFrequency === "daily" && "You'll receive a summary of all notifications once per day"}
              {digestFrequency === "weekly" && "You'll receive a summary of all notifications once per week"}
              {digestFrequency === "disabled" && "You won't receive digest emails"}
              {digestFrequency === "immediate" && "You'll receive notifications immediately as they occur"}
            </p>
          </div>

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-900">
              <p className="font-medium">Quiet Hours</p>
              <p className="mt-1">
                Notifications are suppressed between 6:00 PM and 8:00 AM EST to respect your time.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notification Types */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            Notification Types
          </CardTitle>
          <CardDescription>
            Choose which types of notifications you want to receive
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Violation Alerts */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Compliance Violations</p>
              <p className="text-sm text-muted-foreground">
                Critical compliance and regulatory violations
              </p>
            </div>
            <Switch defaultChecked={preferences?.notificationTypes.violationAlert?.enabled} disabled />
          </div>

          {/* Regulatory Updates */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Regulatory Updates</p>
              <p className="text-sm text-muted-foreground">
                New guidance from regulators (CFPB, OCC, etc.)
              </p>
            </div>
            <Switch defaultChecked={preferences?.notificationTypes.regulatoryUpdate?.enabled} disabled />
          </div>

          {/* Deadline Reminders */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Deadline Reminders</p>
              <p className="text-sm text-muted-foreground">
                Upcoming filing deadlines and report submissions
              </p>
            </div>
            <Switch defaultChecked={preferences?.notificationTypes.deadlineReminder?.enabled} disabled />
          </div>

          {/* Training Reminders */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Training Reminders</p>
              <p className="text-sm text-muted-foreground">
                Required training and certification reminders
              </p>
            </div>
            <Switch defaultChecked={preferences?.notificationTypes.trainingReminder?.enabled} disabled />
          </div>

          {/* Leaderboard Updates */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <p className="font-medium">Leaderboard Updates</p>
              <p className="text-sm text-muted-foreground">
                Performance ranking and leaderboard changes
              </p>
            </div>
            <Switch defaultChecked={preferences?.notificationTypes.leaderboardUpdate?.enabled} disabled />
          </div>
        </CardContent>
      </Card>

      {/* HMDA Validation Email Digest */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            HMDA Validation Email Digest
          </CardTitle>
          <CardDescription>
            Receive automatic HMDA LAR validation summaries by email
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="hmda-email-frequency">Digest Frequency</Label>
            <Select value={hmdaEmailFrequency} onValueChange={(v) => setHmdaEmailFrequency(v as "daily" | "weekly" | "off")}>
              <SelectTrigger id="hmda-email-frequency">
                <SelectValue placeholder="Select frequency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Off — no automatic emails</SelectItem>
                <SelectItem value="daily">Daily — every morning at 8:10 AM</SelectItem>
                <SelectItem value="weekly">Weekly — every Monday morning</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {hmdaEmailFrequency === "off" && "You won't receive automatic HMDA validation emails. Use the \"Email Report\" button on the HMDA page for on-demand delivery."}
              {hmdaEmailFrequency === "daily" && "You'll receive a daily HMDA LAR completeness summary with top missing fields every morning."}
              {hmdaEmailFrequency === "weekly" && "You'll receive a weekly HMDA LAR completeness summary every Monday morning."}
            </p>
          </div>
          {/* Send Digest Now (Batch 65) */}
          <div className="flex items-center justify-between rounded-md border border-dashed border-primary/30 bg-primary/5 px-4 py-3">
            <div>
              <p className="text-sm font-medium">Send Digest Now</p>
              <p className="text-xs text-muted-foreground">Trigger an on-demand HMDA validation email without waiting for the next scheduled run.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => sendDigestNowMutation.mutate()}
              disabled={sendDigestNowMutation.isPending}
            >
              <Mail className="h-3.5 w-3.5 mr-1" />
              {sendDigestNowMutation.isPending ? "Sending…" : "Send Now"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => window.history.back()}>
          Cancel
        </Button>
        <Button onClick={handleSavePreferences} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Preferences"}
        </Button>
      </div>

      {/* Notification Sounds Section */}
      <NotificationSoundPreferences />
    </div>
  );
}
