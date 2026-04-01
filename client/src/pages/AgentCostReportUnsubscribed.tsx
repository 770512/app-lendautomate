/**
 * AgentCostReportUnsubscribed.tsx
 *
 * Shown after a user clicks the one-click unsubscribe link in the monthly
 * agent cost report email. Reads the ?status= query param to show the
 * appropriate message.
 *
 * Routes:
 *   /agent-cost-report-unsubscribed?status=success  → opted out
 *   /agent-cost-report-unsubscribed?status=already  → was already opted out
 */
import { useEffect, useState } from "react";
import { CheckCircle, MailX, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { PageHelpButton } from "@/components/PageHelpButton";

type Status = "success" | "already" | "unknown";

export default function AgentCostReportUnsubscribed() {
  const [status, setStatus] = useState<Status>("unknown");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("status");
    if (s === "success" || s === "already") {
      setStatus(s);
    } else {
      setStatus("unknown");
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-10 max-w-md w-full text-center">
        {/* Icon */}
        <div className="flex justify-center mb-6">
          {status === "success" ? (
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center">
              <MailX className="w-8 h-8 text-amber-400" />
            </div>
          )}
        </div>

        {/* Heading */}
        <h1 className="text-2xl font-bold text-white mb-2">
          {status === "success"
            ? "You've been unsubscribed"
            : status === "already"
            ? "Already unsubscribed"
            : "Unsubscribe"}
        </h1>
              <PageHelpButton />

        {/* Body */}
        <p className="text-slate-400 text-sm leading-relaxed mb-6">
          {status === "success" ? (
            <>
              You will no longer receive the monthly Agent Cost Report email.
              You can re-enable it at any time from the{" "}
              <strong className="text-slate-300">
                AI Agent → Dashboard → Cost Rates
              </strong>{" "}
              section in your portal.
            </>
          ) : status === "already" ? (
            <>
              This email address has already been unsubscribed from the monthly
              Agent Cost Report. No further action is needed.
            </>
          ) : (
            <>
              This unsubscribe link is invalid or has already been used. If you
              continue to receive emails, please contact your administrator.
            </>
          )}
        </p>

        {/* CTA */}
        <Link href="/">
          <Button
            variant="outline"
            className="border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to portal
          </Button>
        </Link>

        {/* Footer note */}
        <p className="mt-6 text-xs text-slate-600">
          LendAutomate · Agent Cost Report · Monthly digest
        </p>
      </div>
    </div>
  );
}
