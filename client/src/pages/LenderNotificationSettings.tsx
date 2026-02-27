import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Bell, BellOff, Smartphone, Loader2, CheckCircle2, AlertCircle, Moon, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

// Convert a base64url string to a Uint8Array for VAPID applicationServerKey
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

function TestNotificationButton() {
  const [sent, setSent] = useState(false);
  const sendTestMut = trpc.lenderPush.sendTestNotification.useMutation({
    onSuccess: () => {
      setSent(true);
      toast.success("Test notification sent! Check your device.");
      setTimeout(() => setSent(false), 5000);
    },
    onError: (e) => toast.error(e.message ?? "Failed to send test notification"),
  });
  return (
    <div className="flex items-center gap-4">
      <Button
        onClick={() => sendTestMut.mutate()}
        disabled={sendTestMut.isPending || sent}
        variant="outline"
        className="gap-2"
      >
        {sendTestMut.isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : sent ? (
          <CheckCircle2 className="w-4 h-4 text-green-500" />
        ) : (
          <Send className="w-4 h-4" />
        )}
        {sent ? "Notification sent!" : "Send test notification"}
      </Button>
      {sent && (
        <p className="text-xs text-muted-foreground">Look for a notification on this device in a few seconds.</p>
      )}
    </div>
  );
}

export default function LenderNotificationSettings() {
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);

  const { data: prefs, refetch: refetchPrefs } = trpc.lenderPush.getPreferences.useQuery();
  const { data: vapidData } = trpc.lenderPush.getVapidPublicKey.useQuery();

  const subscribeMut = trpc.lenderPush.subscribe.useMutation({
    onSuccess: () => { refetchPrefs(); },
  });
  const unsubscribeMut = trpc.lenderPush.unsubscribe.useMutation({
    onSuccess: () => { refetchPrefs(); },
  });
  const updatePrefsMut = trpc.lenderPush.updatePreferences.useMutation({
    onSuccess: () => { toast.success("Preferences saved"); refetchPrefs(); },
    onError: () => toast.error("Failed to save preferences"),
  });

  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setPushSupported(supported);
    if (supported) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.pushManager.getSubscription().then((sub) => {
          if (sub) {
            setPushEnabled(true);
            setCurrentEndpoint(sub.endpoint);
          }
        });
      });
    }
  }, []);

  async function handleEnable() {
    if (!vapidData?.vapidPublicKey) {
      toast.error("Push configuration not available");
      return;
    }
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notification permission denied");
        setLoading(false);
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidData.vapidPublicKey),
      });
      const key = sub.getKey("p256dh");
      const auth = sub.getKey("auth");
      if (!key || !auth) throw new Error("Missing subscription keys");
      await subscribeMut.mutateAsync({
        endpoint: sub.endpoint,
        p256dh: btoa(String.fromCharCode(...new Uint8Array(key))),
        auth: btoa(String.fromCharCode(...new Uint8Array(auth))),
      });
      setPushEnabled(true);
      setCurrentEndpoint(sub.endpoint);
      toast.success("Push notifications enabled!");
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to enable push notifications");
    } finally {
      setLoading(false);
    }
  }

  async function handleDisable() {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await sub.unsubscribe();
        await unsubscribeMut.mutateAsync({ endpoint: sub.endpoint });
      }
      setPushEnabled(false);
      setCurrentEndpoint(null);
      toast.success("Push notifications disabled");
    } catch {
      toast.error("Failed to disable push notifications");
    } finally {
      setLoading(false);
    }
  }

  const togglePref = (key: "notifyNewDeals" | "notifyLoanPayments" | "notifyCapitalCallFunded" | "notifyDocUploads", value: boolean) => {
    updatePrefsMut.mutate({ [key]: value });
  };

  const events = [
    { key: "notifyNewDeals" as const, label: "New Deal Submitted", description: "When a new loan application or deal is created" },
    { key: "notifyLoanPayments" as const, label: "Loan Payment Received", description: "When a borrower payment is posted to a loan" },
    { key: "notifyCapitalCallFunded" as const, label: "Capital Call Funded", description: "When an investor funds a capital call" },
    { key: "notifyDocUploads" as const, label: "Document Uploaded", description: "When a document is uploaded to a deal or loan" },
  ];

  return (
    <div className="max-w-2xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Push Notifications</h1>
        <p className="text-muted-foreground mt-1">
          Receive real-time alerts on this device for key platform events.
        </p>
      </div>

      {/* Subscription card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Smartphone className="w-4 h-4" />
              This Device
            </CardTitle>
            <Badge variant={pushEnabled ? "default" : "secondary"} className={pushEnabled ? "bg-green-600" : ""}>
              {pushEnabled ? "Subscribed" : "Not subscribed"}
            </Badge>
          </div>
          <CardDescription>
            {!pushSupported
              ? "Push notifications are not supported in this browser."
              : pushEnabled
              ? "You will receive push notifications on this device."
              : "Enable push notifications to receive real-time alerts."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!pushSupported ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              Use Chrome, Edge, or Firefox to enable push notifications.
            </div>
          ) : pushEnabled ? (
            <Button variant="outline" onClick={handleDisable} disabled={loading} className="gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellOff className="w-4 h-4" />}
              Disable Push Notifications
            </Button>
          ) : (
            <Button onClick={handleEnable} disabled={loading} className="gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
              Enable Push Notifications
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Event toggles */}
      {pushEnabled && prefs && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Notification Events</CardTitle>
            <CardDescription>Choose which events trigger a push notification.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {events.map(({ key, label, description }) => (
              <div key={key} className="flex items-start justify-between gap-4">
                <div>
                  <Label className="text-sm font-medium">{label}</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
                </div>
                <Switch
                  checked={!!prefs[key]}
                  onCheckedChange={(v) => togglePref(key, v)}
                  disabled={updatePrefsMut.isPending}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Quiet Hours / DND card */}
      {pushEnabled && prefs && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Moon className="w-4 h-4" />
                Do Not Disturb
              </CardTitle>
              <Switch
                checked={!!prefs.quietHoursEnabled}
                onCheckedChange={(v) => updatePrefsMut.mutate({ quietHoursEnabled: v })}
                disabled={updatePrefsMut.isPending}
              />
            </div>
            <CardDescription>
              Suppress push notifications during off-hours. Times are approximate (UTC-based).
            </CardDescription>
          </CardHeader>
          {!!prefs.quietHoursEnabled && (
            <CardContent className="space-y-4">
              <Separator />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium mb-1.5 block">Quiet from</Label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={prefs.quietHoursStart ?? 22}
                    onChange={(e) => updatePrefsMut.mutate({ quietHoursStart: parseInt(e.target.value) })}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {h.toString().padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-sm font-medium mb-1.5 block">Quiet until</Label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={prefs.quietHoursEnd ?? 8}
                    onChange={(e) => updatePrefsMut.mutate({ quietHoursEnd: parseInt(e.target.value) })}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {h.toString().padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Default: 10:00 PM – 8:00 AM. Adjust to match your local timezone offset from UTC.
              </p>
            </CardContent>
          )}
        </Card>
      )}

      {/* Test notification button */}
      {pushEnabled && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Send className="w-4 h-4" />
              Test Notification
            </CardTitle>
            <CardDescription>Send a test push notification to verify your device subscription is working correctly.</CardDescription>
          </CardHeader>
          <CardContent>
            <TestNotificationButton />
          </CardContent>
        </Card>
      )}

      {/* iOS instructions */}
      {pushSupported && !pushEnabled && (
        <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
          <CardContent className="pt-4">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800 dark:text-amber-200">
                <p className="font-medium">iOS / Safari users</p>
                <p className="mt-1">
                  On iPhone/iPad, first add this app to your home screen (Share → Add to Home Screen),
                  then open it from there and enable notifications.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
