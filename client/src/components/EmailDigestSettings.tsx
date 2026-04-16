import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Mail, Clock, Send, Eye } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { EmailDigestPreview } from "./EmailDigestPreview";

export function EmailDigestSettings() {
  const [frequency, setFrequency] = useState<"daily" | "weekly" | "disabled">("disabled");
  const [digestTime, setDigestTime] = useState("09:00");
  const [showPreview, setShowPreview] = useState(false);

  // Fetch preferences
  const { data: prefs, isLoading: prefsLoading } = (trpc as any).emailDigest.getPreferences.useQuery();
  const { data: frequencyOptions } = (trpc as any).emailDigest.getFrequencyOptions.useQuery();
  const { data: timeOptions } = (trpc as any).emailDigest.getTimeOptions.useQuery();

  // Mutations
  const updatePrefsMutation = (trpc as any).emailDigest.updatePreferences.useMutation({
    onSuccess: () => {
      toast.success("Digest preferences updated");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update preferences");
    },
  });

  const sendTestMutation = (trpc as any).emailDigest.sendTestDigest.useMutation({
    onSuccess: () => {
      toast.success("Test digest sent to your email");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to send test digest");
    },
  });

  // Initialize form with fetched preferences
  if (prefs && frequency === "disabled" && !prefsLoading) {
    setFrequency(prefs.frequency as any);
    setDigestTime(prefs.digestTime);
  }

  const handleSavePreferences = async () => {
    updatePrefsMutation.mutate({
      frequency,
      digestTime,
    });
  };

  const isLoading = updatePrefsMutation.isPending || sendTestMutation.isPending;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Email Digest Settings
          </CardTitle>
          <CardDescription>
            Configure how you receive notification digests via email
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Frequency Selection */}
          <div className="space-y-3">
            <label className="text-sm font-medium">Digest Frequency</label>
            <Select value={frequency} onValueChange={(val) => setFrequency(val as any)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {frequencyOptions?.map((opt: any) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <div>
                      <div className="font-medium">{opt.label}</div>
                      <div className="text-xs text-muted-foreground">{opt.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Time Selection */}
          {frequency !== "disabled" && (
            <div className="space-y-3">
              <label className="text-sm font-medium flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Digest Time
              </label>
              <Select value={digestTime} onValueChange={setDigestTime}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {timeOptions?.map((opt: any) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {frequency === "daily"
                  ? "Digest will be sent daily at this time"
                  : "Digest will be sent every Monday at this time"}
              </p>
            </div>
          )}

          {/* Status */}
          <div className="bg-muted p-3 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Current Status</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {frequency === "disabled"
                    ? "Digest emails are disabled"
                    : `${frequency === "daily" ? "Daily" : "Weekly"} digest at ${digestTime}`}
                </p>
              </div>
              <Badge variant={frequency === "disabled" ? "secondary" : "default"}>
                {frequency === "disabled" ? "Disabled" : "Active"}
              </Badge>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-4">
            <Button
              onClick={handleSavePreferences}
              disabled={isLoading}
              className="flex-1"
            >
              Save Preferences
            </Button>
            {frequency !== "disabled" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowPreview(true)}
                  disabled={isLoading}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Preview
                </Button>
                <Button
                  variant="outline"
                  onClick={() => sendTestMutation.mutate()}
                  disabled={isLoading}
                >
                  <Send className="w-4 h-4 mr-2" />
                  Test
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Preview Dialog */}
      {showPreview && (
        <EmailDigestPreview open={showPreview} onOpenChange={setShowPreview} />
      )}
    </div>
  );
}
