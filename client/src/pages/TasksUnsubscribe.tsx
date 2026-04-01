/**
 * /tasks/unsubscribe — One-click escalation digest unsubscribe page (Batch 46)
 *
 * Reads `tenantId` and `token` from the URL query string, calls
 * tasks.unsubscribeDigest (public procedure), and shows a confirmation.
 * No login required.
 */
import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, XCircle, Loader2, BellOff } from "lucide-react";
import { useLocation } from "wouter";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function TasksUnsubscribe() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const tenantId = parseInt(params.get("tenantId") ?? "0", 10);
  const token = params.get("token") ?? "";
  const [, navigate] = useLocation();

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const unsubscribe = trpc.tasks.unsubscribeDigest.useMutation({
    onSuccess: () => setStatus("success"),
    onError: (err) => {
      setStatus("error");
      setErrorMsg(err.message);
    },
  });

  useEffect(() => {
    if (!tenantId || !token) {
      setStatus("error");
      setErrorMsg("Invalid unsubscribe link. Please check the link in your email.");
      return;
    }
    setStatus("loading");
    unsubscribe.mutate({ tenantId, token, origin: window.location.origin });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-4">
          {status === "loading" && (
            <>
              <Loader2 className="w-10 h-10 animate-spin text-muted-foreground" />
              <p className="text-muted-foreground text-sm">Processing your request…</p>
            </>
          )}

          {status === "success" && (
            <>
              <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-xl font-semibold">Unsubscribed successfully</h1>
                  <PageHelpButton />
                </div>
                <p className="text-muted-foreground text-sm mt-1">
                  You will no longer receive escalation digest emails. You can re-enable them at any
                  time in <strong>Tenant Settings → Task Reminders &amp; Escalation</strong>.
                </p>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <BellOff className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Digest schedule set to Off</span>
              </div>
              <Button className="mt-2" onClick={() => navigate("/")}>
                Go to Dashboard
              </Button>
            </>
          )}

          {status === "error" && (
            <>
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center">
                <XCircle className="w-8 h-8 text-red-600" />
              </div>
              <div>
                <h1 className="text-xl font-semibold">Unsubscribe failed</h1>
                <p className="text-muted-foreground text-sm mt-1">{errorMsg}</p>
              </div>
              <Button variant="outline" className="mt-2" onClick={() => navigate("/")}>
                Go to Dashboard
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
