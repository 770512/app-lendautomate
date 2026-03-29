/**
 * DemoModeBanner
 *
 * Shows a dismissible amber banner at the top of the app when Demo Mode is
 * enabled by a Super Admin via Platform Config → Demo Mode tab.
 *
 * The enabled state is stored in the `app_settings` database table and
 * fetched via the `superAdmin.getAppSettings` tRPC query (public read,
 * admin write). Dismiss state is persisted in sessionStorage so it clears
 * on every new browser session, ensuring users always see the banner when
 * they start a fresh demo.
 */
import { X, FlaskConical } from "lucide-react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";

const STORAGE_KEY = "demo-banner-dismissed";

export function DemoModeBanner() {
  const { data } = trpc.superAdmin.getAppSettings.useQuery(undefined, {
    // Refetch every 5 minutes so the banner appears/disappears promptly
    // after a super admin toggles it, without requiring a page reload.
    refetchInterval: 5 * 60 * 1000,
    // Don't throw on auth errors — non-super-admin users will get a 403
    // which we silently treat as "demoMode = false".
    retry: false,
  });

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const isDemoMode = data?.demoMode ?? false;

  if (!isDemoMode || dismissed) return null;

  function dismiss() {
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setDismissed(true);
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 bg-amber-400/90 text-amber-950 px-4 py-2 text-sm font-medium border-b border-amber-500/60 backdrop-blur"
      style={{ zIndex: 60 }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <FlaskConical className="h-4 w-4 shrink-0" />
        <span className="truncate">
          <strong>Demo mode</strong> — this environment contains sample data for demonstration purposes only. No real transactions are processed.
        </span>
      </div>
      <button
        onClick={dismiss}
        aria-label="Dismiss demo mode banner"
        className="shrink-0 rounded p-0.5 hover:bg-amber-500/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
