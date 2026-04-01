import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { CheckCircle, XCircle, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function Unsubscribe() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const token = params.get("token") ?? "";

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const unsubMutation = trpc.helpAnalytics.unsubscribeDigest.useMutation({
    onSuccess: (data) => {
      setStatus("success");
      setMessage(data.message ?? "You have been unsubscribed.");
    },
    onError: (err) => {
      setStatus("error");
      setMessage(err.message ?? "Something went wrong. The link may have expired.");
    },
  });

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No unsubscribe token found in the URL.");
      return;
    }
    setStatus("loading");
    unsubMutation.mutate({ token });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="max-w-md w-full text-center space-y-6">
        {status === "loading" && (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground">Processing your unsubscribe request…</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-semibold text-foreground">Unsubscribed</h1>
              <PageHelpButton />
            </div>
            <p className="text-muted-foreground">{message}</p>
            <p className="text-sm text-muted-foreground">
              You will no longer receive weekly tutorial digest emails. You can re-enable them at any time from your account settings.
            </p>
            <Button asChild variant="outline">
              <Link href="/">Return to app</Link>
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-destructive" />
            <h1 className="text-2xl font-semibold text-foreground">Unsubscribe Failed</h1>
            <p className="text-muted-foreground">{message}</p>
            <p className="text-sm text-muted-foreground">
              If you continue to receive emails, please contact support.
            </p>
            <Button asChild variant="outline">
              <Link href="/">Return to app</Link>
            </Button>
          </>
        )}

        {status === "idle" && (
          <>
            <Mail className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">Preparing unsubscribe…</p>
          </>
        )}
      </div>
    </div>
  );
}
