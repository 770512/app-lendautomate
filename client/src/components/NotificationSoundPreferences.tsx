import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Volume2, Play, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

type SoundType = "chime" | "bell" | "alert" | "beep" | "none";

export function NotificationSoundPreferences() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundType, setSoundType] = useState<SoundType>("chime");
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch sound options
  const { data: soundOptions } = trpc.notificationSounds.getSoundOptions.useQuery();

  // Fetch current preference
  const { data: preference, isLoading } = trpc.notificationSounds.getSoundPreference.useQuery();

  // Update preference mutation
  const updatePrefMutation = trpc.notificationSounds.updateSoundPreference.useMutation({
    onSuccess: () => {
      toast.success("Sound preference updated");
      setIsSaving(false);
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update preference");
      setIsSaving(false);
    },
  });

  // Test notification mutation
  const testNotificationMutation = trpc.notificationSounds.sendTestNotification.useMutation({
    onSuccess: () => {
      // Play sound locally
      playTestSound(soundType);
      toast.success("Test notification sent");
      setIsTesting(false);
    },
    onError: (error) => {
      toast.error(error.message || "Failed to send test notification");
      setIsTesting(false);
    },
  });

  // Initialize from preference
  useEffect(() => {
    if (preference) {
      setSoundEnabled(preference.soundEnabled ?? true);
      setSoundType((preference.soundType as SoundType) ?? "chime");
    }
  }, [preference]);

  const handleSavePreference = async () => {
    setIsSaving(true);
    updatePrefMutation.mutate({
      soundEnabled,
      soundType,
    });
  };

  const handleTestSound = async () => {
    setIsTesting(true);
    testNotificationMutation.mutate({
      soundType,
      title: "Test Notification",
      message: "This is a test notification with the selected sound",
    });
  };

  const playTestSound = (type: SoundType) => {
    if (type === "none") return;

    // Create a simple beep using Web Audio API
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      // Different sounds based on type
      switch (type) {
        case "chime":
          oscillator.frequency.value = 800;
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.5);
          break;
        case "bell":
          oscillator.frequency.value = 1000;
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.8);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.8);
          break;
        case "alert":
          oscillator.frequency.value = 1200;
          gainNode.gain.setValueAtTime(0.4, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.3);
          break;
        case "beep":
          oscillator.frequency.value = 600;
          gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 0.2);
          break;
      }
    } catch (error) {
      console.warn("Could not play sound:", error);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="w-5 h-5" />
            Notification Sounds
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-10 bg-muted rounded-lg w-1/2"></div>
            <div className="h-10 bg-muted rounded-lg w-1/3"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Volume2 className="w-5 h-5" />
          Notification Sounds
        </CardTitle>
        <CardDescription>
          Configure sound alerts for incoming notifications
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Enable/Disable Sounds */}
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div>
            <p className="font-medium">Enable Notification Sounds</p>
            <p className="text-sm text-muted-foreground">
              Play sound when notifications arrive
            </p>
          </div>
          <Switch
            checked={soundEnabled}
            onCheckedChange={setSoundEnabled}
            disabled={isSaving}
          />
        </div>

        {/* Sound Selection */}
        {soundEnabled && (
          <div className="space-y-3">
            <div>
              <Label htmlFor="sound-type" className="text-base font-medium">
                Select Sound
              </Label>
              <p className="text-sm text-muted-foreground mt-1">
                Choose which sound plays for notifications
              </p>
            </div>
            <Select value={soundType} onValueChange={(value) => setSoundType(value as SoundType)}>
              <SelectTrigger id="sound-type">
                <SelectValue placeholder="Select a sound" />
              </SelectTrigger>
              <SelectContent>
                {soundOptions?.sounds.map((sound) => (
                  <SelectItem key={sound.value} value={sound.value}>
                    <div className="flex items-center gap-2">
                      <span>{sound.label}</span>
                      <span className="text-xs text-muted-foreground">
                        — {sound.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Test Sound Button */}
        {soundEnabled && soundType !== "none" && (
          <div className="pt-2">
            <Button
              onClick={handleTestSound}
              disabled={isTesting}
              variant="outline"
              className="w-full"
            >
              {isTesting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Testing...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Test Sound
                </>
              )}
            </Button>
          </div>
        )}

        {/* Browser Notification Permission */}
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm font-medium text-blue-900">Browser Notifications</p>
          <p className="text-sm text-blue-800 mt-1">
            To receive desktop notifications, you may need to grant permission in your browser settings.
          </p>
        </div>

        {/* Save Button */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => {
              setSoundEnabled(preference?.soundEnabled ?? true);
              setSoundType((preference?.soundType as SoundType) ?? "chime");
            }}
            disabled={isSaving}
          >
            Reset
          </Button>
          <Button onClick={handleSavePreference} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Preferences"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
