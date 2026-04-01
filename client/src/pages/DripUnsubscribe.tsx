/**
 * DripUnsubscribe.tsx
 * Public route: /drip-unsubscribe/:token
 *
 * Calls GET /api/drip/track/:token/unsubscribe on mount and renders a
 * branded LendAutomate confirmation page — no auth required.
 */
import { useEffect, useState } from "react";
import { useParams, Link } from "wouter";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  MailX,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";

type Status = "loading" | "success" | "already" | "invalid" | "error";

export default function DripUnsubscribe() {
  const { token } = useParams<{ token: string }>();
  const [status, setStatus] = useState<Status>("loading");
  const [campaignName, setCampaignName] = useState<string>("");

  useEffect(() => {
    if (!token || !/^[a-f0-9]{32,64}$/.test(token)) {
      setStatus("invalid");
      return;
    }

    fetch(`/api/drip/track/${token}/unsubscribe-json`)
      .then((r) => r.json())
      .then((data: { ok: boolean; alreadyUnsubscribed?: boolean; campaignName?: string; error?: string }) => {
        if (data.ok) {
          setCampaignName(data.campaignName ?? "");
          setStatus(data.alreadyUnsubscribed ? "already" : "success");
        } else {
          setStatus(data.error === "invalid_token" ? "invalid" : "error");
        }
      })
      .catch(() => setStatus("error"));
  }, [token]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-sm">
        <div className="max-w-xl mx-auto px-6 py-4 flex items-center gap-3">
          <img
            src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/kWbkvqGOPjUUPbrf.png"
            alt="LendAutomate"
            className="h-9 w-auto object-contain"
          />
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-10 text-center space-y-6">

          {/* Loading */}
          {status === "loading" && (
            <>
              <Loader2 className="mx-auto h-14 w-14 animate-spin text-slate-400" />
              <p className="text-slate-500 text-sm">Processing your request…</p>
            </>
          )}

          {/* Success */}
          {status === "success" && (
            <>
              <div className="mx-auto w-16 h-16 rounded-full bg-green-50 flex items-center justify-center">
                <CheckCircle2 className="h-9 w-9 text-green-500" />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-2xl font-semibold text-slate-900">You're unsubscribed</h1>
                  <PageHelpButton />
                </div>
                {campaignName && (
                  <p className="mt-1 text-sm text-slate-500">
                    From campaign: <span className="font-medium text-slate-700">{campaignName}</span>
                  </p>
                )}
              </div>
              <p className="text-slate-500 text-sm leading-relaxed">
                You will no longer receive messages from this drip campaign. If
                this was a mistake, please contact your lender directly to
                re-enroll.
              </p>
              <div className="pt-2 flex flex-col gap-3">
                <Button asChild variant="outline" className="w-full">
                  <Link href="/">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Return to app
                  </Link>
                </Button>
              </div>
            </>
          )}

          {/* Already unsubscribed */}
          {status === "already" && (
            <>
              <div className="mx-auto w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center">
                <MailX className="h-9 w-9 text-blue-400" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">Already unsubscribed</h1>
              </div>
              <p className="text-slate-500 text-sm leading-relaxed">
                You were already removed from this campaign. No further action
                is needed.
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link href="/">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Return to app
                </Link>
              </Button>
            </>
          )}

          {/* Invalid token */}
          {status === "invalid" && (
            <>
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center">
                <XCircle className="h-9 w-9 text-amber-400" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">Invalid link</h1>
              </div>
              <p className="text-slate-500 text-sm leading-relaxed">
                This unsubscribe link is invalid or has already been used.
                Please contact your lender if you need to update your
                communication preferences.
              </p>
            </>
          )}

          {/* Generic error */}
          {status === "error" && (
            <>
              <div className="mx-auto w-16 h-16 rounded-full bg-red-50 flex items-center justify-center">
                <XCircle className="h-9 w-9 text-red-400" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">Something went wrong</h1>
              </div>
              <p className="text-slate-500 text-sm leading-relaxed">
                We couldn't process your request right now. Please try again
                later or contact your lender directly.
              </p>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setStatus("loading");
                  fetch(`/api/drip/track/${token}/unsubscribe-json`)
                    .then((r) => r.json())
                    .then((data: { ok: boolean; alreadyUnsubscribed?: boolean; campaignName?: string }) => {
                      if (data.ok) {
                        setCampaignName(data.campaignName ?? "");
                        setStatus(data.alreadyUnsubscribed ? "already" : "success");
                      } else {
                        setStatus("error");
                      }
                    })
                    .catch(() => setStatus("error"));
                }}
              >
                Try again
              </Button>
            </>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/60 py-4 text-center">
        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} LendAutomate · Private Lending Platform
        </p>
      </footer>
    </div>
  );
}
