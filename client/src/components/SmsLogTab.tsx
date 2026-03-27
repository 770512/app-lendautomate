/**
 * SmsLogTab — SMS Delivery Log for a Loan
 * Shows all outbound SMS messages for a given loan, with opt-out toggle.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { MessageSquare, PhoneOff, PhoneCall } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  sent: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
  opted_out: "bg-amber-100 text-amber-800",
};

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

interface Props {
  loanId: number;
}

export function SmsLogTab({ loanId }: Props) {
  const utils = trpc.useUtils();
  const [confirmOptOut, setConfirmOptOut] = useState(false);

  const { data: logs, isLoading } = trpc.sms.listByLoan.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );

  // Get loan opt-out status from the loan query (already loaded by parent)
  const { data: loanData } = trpc.loans.getById.useQuery(
    { id: loanId },
    { enabled: loanId > 0 }
  );
  const isOptedOut = loanData?.smsOptedOut ?? false;

  const updateOptOut = trpc.sms.updateOptOut.useMutation({
    onSuccess: (_, vars) => {
      utils.sms.listByLoan.invalidate({ loanId });
      utils.loans.getById.invalidate({ id: loanId });
      toast.success(vars.optedOut ? "Borrower opted out of SMS" : "SMS opt-out removed");
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4 pt-2">
      {/* Opt-out status banner */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
              SMS Delivery Log
            </CardTitle>
            <div className="flex items-center gap-3">
              {isOptedOut && (
                <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                  <PhoneOff className="h-3 w-3 mr-1" />
                  SMS Opted Out
                </Badge>
              )}
              <AlertDialog open={confirmOptOut} onOpenChange={setConfirmOptOut}>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={isOptedOut ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50" : "border-red-300 text-red-700 hover:bg-red-50"}
                  >
                    {isOptedOut ? (
                      <><PhoneCall className="h-3.5 w-3.5 mr-1.5" />Re-enable SMS</>
                    ) : (
                      <><PhoneOff className="h-3.5 w-3.5 mr-1.5" />Mark as Opted Out</>
                    )}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {isOptedOut ? "Re-enable SMS for this borrower?" : "Mark borrower as SMS opted-out?"}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {isOptedOut
                        ? "This will allow future automated SMS messages to be sent to this borrower."
                        : "This will suppress all future automated SMS messages to this borrower. This action mirrors a STOP keyword received via Twilio."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => updateOptOut.mutate({ loanId, optedOut: !isOptedOut })}
                      className={isOptedOut ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}
                    >
                      {isOptedOut ? "Re-enable SMS" : "Opt Out"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : !logs || logs.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No SMS messages have been sent for this loan yet.
              <p className="mt-1 text-xs">Messages are sent automatically by the Automation Engine when a <em>send_sms</em> rule fires.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sent At</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Twilio SID</TableHead>
                  <TableHead className="max-w-xs">Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map(row => (
                  <TableRow key={row.id}>
                    <TableCell className="text-sm whitespace-nowrap">{fmtDate(row.sentAt)}</TableCell>
                    <TableCell className="text-sm font-mono">{row.to}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_COLORS[row.status ?? "failed"] ?? "bg-gray-100 text-gray-700"}>
                        {row.status ?? "unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {row.twilioSid ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm max-w-xs truncate" title={row.body ?? ""}>
                      {row.body ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
