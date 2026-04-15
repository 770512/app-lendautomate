import { AlertTriangle, X, RefreshCw } from "lucide-react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface CancellationBannerProps {
  /** The add-on module key to check (e.g. "compliancePack", "smsAutomation", "aiCredit") */
  addonKey: "aiCredit" | "smsAutomation" | "compliancePack";
  /** Human-readable module name for the banner text */
  moduleName: string;
}

/**
 * Renders a dismissible amber warning banner when the given add-on is
 * scheduled for cancellation at the end of the current billing period.
 * Includes a one-click "Reactivate" button that calls myProducts.reactivateAddon.
 * Returns null if the module is active (not pending cancellation).
 */
export function CancellationBanner({ addonKey, moduleName }: CancellationBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const utils = trpc.useUtils();
  const { data: subscriptions = [] } = trpc.myProducts.getAddonSubscriptions.useQuery();

  const reactivateMutation = trpc.myProducts.reactivateAddon.useMutation({
    onSuccess: () => {
      toast.success(`${moduleName} subscription reactivated. Your access will continue uninterrupted.`);
      utils.myProducts.getAddonSubscriptions.invalidate();
      utils.productConfig.getMyProducts.invalidate();
    },
    onError: (e) => toast.error(`Failed to reactivate: ${e.message}`),
  });

  if (dismissed) return null;

  const sub = subscriptions.find((s) => s.addon === addonKey);
  if (!sub?.cancelAtPeriodEnd) return null;

  const cancelDate = sub.cancelAt
    ? new Date(sub.cancelAt as string | number).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "the end of your billing period";

  return (
    <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-4 py-3 mb-4 text-amber-800 dark:text-amber-300">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="flex-1 text-sm">
        <p className="font-semibold mb-1">{moduleName} access ends on {cancelDate}</p>
        <p className="text-xs opacity-80">
          Your subscription is scheduled to cancel at the end of the current billing period. Click
          <strong> Reactivate</strong> below to keep your access, or manage your subscription in the
          Billing tab of your Settings.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs border-amber-400 text-amber-800 dark:text-amber-300 dark:border-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/40 bg-transparent"
          disabled={reactivateMutation.isPending}
          onClick={() => reactivateMutation.mutate({ addon: addonKey })}
        >
          {reactivateMutation.isPending ? (
            <RefreshCw className="w-3 h-3 animate-spin mr-1" />
          ) : (
            <RefreshCw className="w-3 h-3 mr-1" />
          )}
          Reactivate
        </Button>
        <button
          aria-label="Dismiss"
          className="shrink-0 rounded p-0.5 hover:bg-amber-200 dark:hover:bg-amber-800"
          onClick={() => setDismissed(true)}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
