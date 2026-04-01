import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { PageHelpButton } from "@/components/PageHelpButton";

/**
 * CopilotRenewPage — /copilot/renew?token=...
 * Public landing page: reads token from URL search params, calls renewShareFromToken,
 * and shows a confirmation with the new sharedUntil date.
 */
export default function CopilotRenewPage() {
  const searchParams = new URLSearchParams(window.location.search);
  const token = searchParams.get("token") ?? "";

  const [called, setCalled] = useState(false);

  const renewMutation = trpc.copilot.renewShareFromToken.useMutation();

  useEffect(() => {
    if (token && !called) {
      setCalled(true);
      renewMutation.mutate({ token });
    }
  }, [token]);

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3 max-w-md px-6">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-semibold text-destructive">Invalid Renew Link</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground">No renewal token was found in the URL. Please use the link from your email.</p>
          <a href="/" className="inline-block mt-2 text-sm text-amber-600 underline">Request new link</a>
        </div>
      </div>
    );
  }

  if (renewMutation.isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3 max-w-md px-6">
          <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Extending sharing…</p>
        </div>
      </div>
    );
  }

  if (renewMutation.isError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3 max-w-md px-6">
          <h1 className="text-2xl font-semibold text-destructive">Renewal Failed</h1>
          <p className="text-muted-foreground">
            {renewMutation.error?.message ?? "The renew link may have expired or already been used."}
          </p>
        </div>
      </div>
    );
  }

  if (renewMutation.isSuccess) {
    const sharedUntil = renewMutation.data?.sharedUntil
      ? new Date(renewMutation.data.sharedUntil).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : null;

    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4 max-w-md px-6">
          <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-7 h-7 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Sharing Extended</h1>
          {sharedUntil ? (
            <p className="text-muted-foreground">
              Sharing extended until <span className="font-medium text-foreground">{sharedUntil}</span>.
            </p>
          ) : (
            <p className="text-muted-foreground">Sharing has been successfully extended.</p>
          )}
          <a
            href="/"
            className="inline-block mt-4 px-5 py-2 rounded-md bg-amber-500 text-white text-sm font-medium hover:bg-amber-600 transition-colors"
          >
            Return to Dashboard
          </a>
        </div>
      </div>
    );
  }

  return null;
}
