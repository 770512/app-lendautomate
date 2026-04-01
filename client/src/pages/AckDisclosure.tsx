/**
 * AckDisclosure (Sprint 133)
 *
 * Public page that handles disclosure acknowledgement via one-time token.
 * Route: /ack/:token
 *
 * Reads token from URL params, calls acknowledgeDisclosure mutation,
 * and shows a confirmation message on success.
 */
import React, { useEffect, useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHelpButton } from "@/components/PageHelpButton";

type AckState = "loading" | "success" | "already" | "error";

export function AckDisclosure() {
  // useParams reads token from /ack/:token route
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const [ackState, setAckState] = useState<AckState>("loading");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const acknowledgeMutation = trpc.disclosures.acknowledgeDisclosure.useMutation({
    onSuccess: (data) => {
      if (data.alreadyAcknowledged) {
        setAckState("already");
      } else {
        setAckState("success");
      }
    },
    onError: (err) => {
      setErrorMsg(err.message ?? "Invalid or expired token");
      setAckState("error");
    },
  });

  useEffect(() => {
    if (token) {
      acknowledgeMutation.mutate({ token });
    } else {
      setErrorMsg("No acknowledgement token provided.");
      setAckState("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="flex justify-end"><PageHelpButton /></div>
      <Card className="max-w-md w-full shadow-lg">
        <CardHeader className="text-center pb-2">
          <CardTitle className="text-xl font-semibold">
            Disclosure Acknowledgement
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 py-6">
          {ackState === "loading" && (
            <>
              <Loader2 className="w-12 h-12 text-teal-600 animate-spin" />
              <p className="text-muted-foreground text-sm">
                Processing your acknowledgement…
              </p>
            </>
          )}

          {ackState === "success" && (
            <>
              <CheckCircle2 className="w-14 h-14 text-green-600" />
              <div className="text-center">
                <p className="text-lg font-semibold text-green-700">
                  Acknowledged — Thank You!
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Your disclosure has been successfully acknowledged and confirmed.
                  You may close this window.
                </p>
              </div>
            </>
          )}

          {ackState === "already" && (
            <>
              <CheckCircle2 className="w-14 h-14 text-blue-500" />
              <div className="text-center">
                <p className="text-lg font-semibold text-blue-700">
                  Already Acknowledged
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  This disclosure was already confirmed. No further action needed.
                </p>
              </div>
            </>
          )}

          {ackState === "error" && (
            <>
              <XCircle className="w-14 h-14 text-red-500" />
              <div className="text-center">
                <p className="text-lg font-semibold text-red-700">
                  Acknowledgement Failed
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {errorMsg || "Invalid or expired acknowledgement link."}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default AckDisclosure;
