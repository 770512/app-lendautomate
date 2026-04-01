/**
 * TasksResubscribe — Batch 47
 * One-click re-subscribe page for the escalation digest.
 * Linked from the confirmation email sent after unsubscribing.
 */
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Loader2, CheckCircle, XCircle, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function TasksResubscribe() {
  const [, navigate] = useLocation();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  const resubscribe = trpc.tasks.resubscribeDigest.useMutation({
    onSuccess: () => setStatus("success"),
    onError: (err) => {
      setStatus("error");
      setErrorMsg(err.message);
    },
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const tenantId = Number(params.get("tenantId"));
    if (!token || !tenantId || isNaN(tenantId)) {
      setStatus("error");
      setErrorMsg("Missing or invalid re-subscribe link parameters.");
      return;
    }
    resubscribe.mutate({ token, tenantId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="max-w-sm w-full text-center space-y-5">
        {status === "loading" && (
          <>
            <Loader2 className="w-10 h-10 animate-spin text-amber-500 mx-auto" />
            <p className="text-muted-foreground text-sm">Re-subscribing you to escalation digests…</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-xl font-bold">Re-subscribed!</h1>
              <PageHelpButton />
            </div>
            <p className="text-muted-foreground text-sm">
              You will receive the nightly escalation digest again. You can change your preference at any time in
              <strong> Tenant Settings → Task Reminders</strong>.
            </p>
            <Button onClick={() => navigate("/settings/tenant-config")} className="mt-2">
              <Bell className="w-4 h-4 mr-2" />
              Open Tenant Settings
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="w-12 h-12 text-red-500 mx-auto" />
            <h1 className="text-xl font-bold">Re-subscribe failed</h1>
            <p className="text-muted-foreground text-sm">{errorMsg || "The re-subscribe link is invalid or has expired."}</p>
            <Button variant="outline" onClick={() => navigate("/")}>
              Go to dashboard
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
