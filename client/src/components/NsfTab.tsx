/**
 * NsfTab — Non-Sufficient Funds management tab for Loan Detail
 *
 * Shows all NSF events for a loan with:
 * - Summary stats (total events, open events, total fees)
 * - Per-event cards with status badge, fee info, and action buttons
 * - Waive fee dialog
 * - Re-present scheduling
 * - Mark resolved / charge off actions
 */

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle, Clock, RefreshCw, XCircle, DollarSign } from "lucide-react";

// ── Status badge config ───────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }> = {
  pending: { label: "Pending", variant: "secondary", icon: <Clock className="w-3 h-3" /> },
  fee_assessed: { label: "Fee Assessed", variant: "default", icon: <DollarSign className="w-3 h-3" /> },
  re_presented: { label: "Re-Presented", variant: "default", icon: <RefreshCw className="w-3 h-3" /> },
  resolved: { label: "Resolved", variant: "outline", icon: <CheckCircle className="w-3 h-3" /> },
  waived: { label: "Fee Waived", variant: "outline", icon: <CheckCircle className="w-3 h-3" /> },
  charged_off: { label: "Charged Off", variant: "destructive", icon: <XCircle className="w-3 h-3" /> },
};

// ── Waive Fee Dialog ──────────────────────────────────────────────────────────

function WaiveFeeDialog({
  nsfEventId,
  open,
  onClose,
}: {
  nsfEventId: number;
  open: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const utils = trpc.useUtils();

  const waiveFee = trpc.nsf.waiveFee.useMutation({
    onSuccess: () => {
      toast.success("NSF fee waived successfully");
      utils.nsf.listByLoan.invalidate();
      utils.nsf.getLoanNsfSummary.invalidate();
      setReason("");
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Waive NSF Fee</DialogTitle>
          <DialogDescription>
            Provide a reason for waiving this NSF fee. This action is logged for audit purposes.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label htmlFor="waive-reason">Reason</Label>
          <Textarea
            id="waive-reason"
            placeholder="e.g. First-time occurrence, borrower in good standing..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => waiveFee.mutate({ id: nsfEventId, reason })}
            disabled={!reason.trim() || waiveFee.isPending}
          >
            {waiveFee.isPending ? "Waiving..." : "Waive Fee"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── NSF Event Card ────────────────────────────────────────────────────────────

function NsfEventCard({ event, loanId }: { event: any; loanId: number }) {
  const [waiveOpen, setWaiveOpen] = useState(false);
  const utils = trpc.useUtils();

  const scheduleRePresent = trpc.nsf.scheduleRePresent.useMutation({
    onSuccess: (data) => {
      toast.success(`Re-presentation scheduled for ${new Date(data.rePresentAt!).toLocaleDateString()}`);
      utils.nsf.listByLoan.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const markResolved = trpc.nsf.markResolved.useMutation({
    onSuccess: () => {
      toast.success("NSF event marked as resolved");
      utils.nsf.listByLoan.invalidate();
      utils.nsf.getLoanNsfSummary.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const chargeOff = trpc.nsf.chargeOff.useMutation({
    onSuccess: () => {
      toast.success("NSF event charged off");
      utils.nsf.listByLoan.invalidate();
      utils.nsf.getLoanNsfSummary.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const cfg = STATUS_CONFIG[event.status] ?? STATUS_CONFIG.pending;
  const isOpen = !["resolved", "waived", "charged_off"].includes(event.status);
  const canRePresent = isOpen && event.representAttempt < 3 && event.status !== "re_presented";

  return (
    <>
      <Card className="border border-border">
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start justify-between gap-3">
            {/* Left: event info */}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={cfg.variant} className="flex items-center gap-1 text-xs">
                  {cfg.icon}
                  {cfg.label}
                </Badge>
                <span className="text-sm font-medium text-foreground">
                  ${parseFloat(event.amount).toLocaleString("en-CA", { minimumFractionDigits: 2 })}
                </span>
                {event.feeAmount && parseFloat(event.feeAmount) > 0 && (
                  <span className={`text-xs ${event.feeWaived ? "line-through text-muted-foreground" : "text-amber-600 dark:text-amber-400"}`}>
                    Fee: ${parseFloat(event.feeAmount).toFixed(2)}
                    {event.feeWaived && " (waived)"}
                  </span>
                )}
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div>Occurred: {new Date(event.occurredAt).toLocaleString()}</div>
                {event.failureReason && <div>Reason: {event.failureReason}</div>}
                {event.stripeFailureCode && <div>Code: {event.stripeFailureCode}</div>}
                {event.representAttempt > 0 && (
                  <div>Re-presentation attempts: {event.representAttempt}/3</div>
                )}
                {event.rePresentAt && event.status === "re_presented" && (
                  <div>Scheduled: {new Date(event.rePresentAt).toLocaleDateString()}</div>
                )}
                {event.resolvedAt && (
                  <div>Resolved: {new Date(event.resolvedAt).toLocaleString()}</div>
                )}
                {event.feeWaivedAt && (
                  <div>Fee waived: {new Date(event.feeWaivedAt).toLocaleString()}</div>
                )}
                {event.feeWaivedReason && (
                  <div className="italic">"{event.feeWaivedReason}"</div>
                )}
              </div>
            </div>

            {/* Right: action buttons */}
            {isOpen && (
              <div className="flex flex-col gap-1.5 shrink-0">
                {!event.feeWaived && parseFloat(event.feeAmount ?? "0") > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7"
                    onClick={() => setWaiveOpen(true)}
                  >
                    Waive Fee
                  </Button>
                )}
                {canRePresent && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7"
                    onClick={() => scheduleRePresent.mutate({ id: event.id })}
                    disabled={scheduleRePresent.isPending}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Re-present
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7 text-green-600 border-green-200 hover:bg-green-50"
                  onClick={() => markResolved.mutate({ id: event.id })}
                  disabled={markResolved.isPending}
                >
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Resolve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7 text-destructive border-destructive/20 hover:bg-destructive/5"
                  onClick={() => chargeOff.mutate({ id: event.id })}
                  disabled={chargeOff.isPending}
                >
                  <XCircle className="w-3 h-3 mr-1" />
                  Charge Off
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <WaiveFeeDialog
        nsfEventId={event.id}
        open={waiveOpen}
        onClose={() => setWaiveOpen(false)}
      />
    </>
  );
}

// ── Main NsfTab ───────────────────────────────────────────────────────────────

interface NsfTabProps {
  loanId: number;
}

export function NsfTab({ loanId }: NsfTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: summary, isLoading: summaryLoading } = trpc.nsf.getLoanNsfSummary.useQuery({ loanId });
  const { data: events, isLoading: eventsLoading } = trpc.nsf.listByLoan.useQuery({
    loanId,
    ...(statusFilter !== "all" ? { status: statusFilter as any } : {}),
  });

  const STATUS_FILTERS = [
    { value: "all", label: "All" },
    { value: "pending", label: "Pending" },
    { value: "fee_assessed", label: "Fee Assessed" },
    { value: "re_presented", label: "Re-Presented" },
    { value: "resolved", label: "Resolved" },
    { value: "waived", label: "Waived" },
    { value: "charged_off", label: "Charged Off" },
  ];

  return (
    <div className="space-y-4 p-1">
      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {summaryLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-4 pb-3">
                <div className="h-6 bg-muted rounded w-12 mb-1" />
                <div className="h-3 bg-muted rounded w-20" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <Card>
              <CardContent className="pt-4 pb-3">
                <div className="text-2xl font-bold">{summary?.totalEvents ?? 0}</div>
                <div className="text-xs text-muted-foreground">Total NSF Events</div>
              </CardContent>
            </Card>
            <Card className={summary?.openEvents ? "border-amber-200 dark:border-amber-800" : ""}>
              <CardContent className="pt-4 pb-3">
                <div className={`text-2xl font-bold ${summary?.openEvents ? "text-amber-600 dark:text-amber-400" : ""}`}>
                  {summary?.openEvents ?? 0}
                </div>
                <div className="text-xs text-muted-foreground">Open Events</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3">
                <div className="text-2xl font-bold">
                  ${(summary?.totalFees ?? 0).toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground">Total Fees Assessed</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3">
                <div className="text-2xl font-bold">{summary?.currentYearEvents ?? 0}</div>
                <div className="text-xs text-muted-foreground">This Year</div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
              statusFilter === f.value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* NSF event list */}
      {eventsLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-4 pb-3">
                <div className="h-4 bg-muted rounded w-1/3 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !events?.length ? (
        <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
          <CheckCircle className="w-10 h-10 mb-3 text-green-500/50" />
          <p className="font-medium">No NSF events</p>
          <p className="text-sm mt-1">
            {statusFilter === "all"
              ? "This loan has no returned payments on record."
              : `No NSF events with status "${statusFilter}".`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((event) => (
            <NsfEventCard key={event.id} event={event} loanId={loanId} />
          ))}
        </div>
      )}
    </div>
  );
}

export default NsfTab;
