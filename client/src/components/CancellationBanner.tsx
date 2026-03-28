import { AlertTriangle, X, ExternalLink } from "lucide-react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

interface CancellationBannerProps {
  /** The add-on module key to check (e.g. "compliancePack", "investorPortal") */
  addonKey: string;
  /** Human-readable module name for the banner text */
  moduleName: string;
}

/**
 * Renders a dismissible amber warning banner when the given add-on is
 * scheduled for cancellation at the end of the current billing period.
 * Returns null if the module is active (not pending cancellation).
 */
export function CancellationBanner({ addonKey, moduleName }: CancellationBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const { data: subscriptions = [] } = trpc.myProducts.getAddonSubscriptions.useQuery();

  if (dismissed) return null;

  const sub = subscriptions.find((s) => s.addonKey === addonKey);
  if (!sub?.cancelAtPeriodEnd) return null;

  const cancelDate = sub.cancelAt
    ? new Date(sub.cancelAt as string).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "the end of your billing period";

  return (
    <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-4 py-3 mb-4 text-amber-800 dark:text-amber-300">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="flex-1 text-sm">
        <span className="font-semibold">{moduleName}</span> access is scheduled to end on{" "}
        <span className="font-semibold">{cancelDate}</span>. To keep access, reactivate your
        subscription in{" "}
        <Link href="/settings?tab=billing" className="underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-200">
          Billing Settings
        </Link>
        {" "}or via the{" "}
        <button
          className="underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-200 inline-flex items-center gap-0.5"
          onClick={() => window.open("https://billing.stripe.com/p/login", "_blank")}
        >
          Stripe portal <ExternalLink className="w-3 h-3" />
        </button>
        .
      </div>
      <button
        aria-label="Dismiss"
        className="shrink-0 rounded p-0.5 hover:bg-amber-200 dark:hover:bg-amber-800"
        onClick={() => setDismissed(true)}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
