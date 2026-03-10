import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Clock, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

interface NotificationSnoozeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notificationId: number;
  onSnoozeSuccess?: () => void;
}

export function NotificationSnoozeDialog({
  open,
  onOpenChange,
  notificationId,
  onSnoozeSuccess,
}: NotificationSnoozeDialogProps) {
  const [selectedPreset, setSelectedPreset] = useState<"1h" | "4h" | "1d" | null>(null);
  const [customHours, setCustomHours] = useState<number>(1);
  const [customMinutes, setCustomMinutes] = useState<number>(0);
  const [useCustom, setUseCustom] = useState(false);

  // Fetch snooze presets
  const { data: presets } = trpc.notificationSnooze.getSnoozePresets.useQuery();

  // Snooze mutations
  const snoozeByPresetMutation = trpc.notificationSnooze.snoozeByPreset.useMutation({
    onSuccess: () => {
      toast.success("Notification snoozed");
      onOpenChange(false);
      onSnoozeSuccess?.();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to snooze notification");
    },
  });

  const snoozeByDurationMutation = trpc.notificationSnooze.snoozeByDuration.useMutation({
    onSuccess: () => {
      toast.success("Notification snoozed");
      onOpenChange(false);
      onSnoozeSuccess?.();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to snooze notification");
    },
  });

  const handleSnoozePreset = (preset: "1h" | "4h" | "1d") => {
    snoozeByPresetMutation.mutate({
      notificationId,
      preset,
    });
  };

  const handleSnoozeCustom = () => {
    const durationMs = (customHours * 60 + customMinutes) * 60 * 1000;

    if (durationMs <= 0) {
      toast.error("Duration must be greater than 0");
      return;
    }

    snoozeByDurationMutation.mutate({
      notificationId,
      durationMs,
    });
  };

  const isLoading = snoozeByPresetMutation.isPending || snoozeByDurationMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Snooze Notification
          </DialogTitle>
          <DialogDescription>
            Choose how long to snooze this notification
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Preset Options */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Quick Snooze</Label>
            <div className="grid grid-cols-3 gap-2">
              {presets?.map(preset => (
                <Button
                  key={preset.id}
                  variant={selectedPreset === preset.id && !useCustom ? "default" : "outline"}
                  className="w-full"
                  onClick={() => {
                    setSelectedPreset(preset.id as any);
                    setUseCustom(false);
                  }}
                  disabled={isLoading}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-muted" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          {/* Custom Duration */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Custom Duration</Label>
            <div className="flex gap-2">
              <div className="flex-1">
                <Label htmlFor="hours" className="text-xs text-muted-foreground">
                  Hours
                </Label>
                <Input
                  id="hours"
                  type="number"
                  min="0"
                  max="24"
                  value={customHours}
                  onChange={e => {
                    setCustomHours(Math.max(0, parseInt(e.target.value) || 0));
                    setUseCustom(true);
                  }}
                  disabled={isLoading}
                  className="mt-1"
                />
              </div>
              <div className="flex-1">
                <Label htmlFor="minutes" className="text-xs text-muted-foreground">
                  Minutes
                </Label>
                <Input
                  id="minutes"
                  type="number"
                  min="0"
                  max="59"
                  value={customMinutes}
                  onChange={e => {
                    const val = Math.max(0, Math.min(59, parseInt(e.target.value) || 0));
                    setCustomMinutes(val);
                    setUseCustom(true);
                  }}
                  disabled={isLoading}
                  className="mt-1"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Total: {customHours}h {customMinutes}m
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (useCustom) {
                handleSnoozeCustom();
              } else if (selectedPreset) {
                handleSnoozePreset(selectedPreset);
              } else {
                toast.error("Please select a snooze duration");
              }
            }}
            disabled={isLoading || (!selectedPreset && !useCustom)}
          >
            {isLoading ? "Snoozing..." : "Snooze"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
