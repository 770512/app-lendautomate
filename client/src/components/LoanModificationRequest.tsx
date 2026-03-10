import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertCircle, CheckCircle, Clock, FileText, Send } from "lucide-react";
import { toast } from "sonner";

interface LoanModificationRequestProps {
  loanId: string;
  currentRate: number;
  currentTerm: number;
  currentPayment: number;
  onSubmit?: (data: ModificationRequest) => void;
}

export interface ModificationRequest {
  loanId: string;
  requestType: "rate_change" | "term_change" | "payment_change" | "combined";
  newRate?: number;
  newTerm?: number;
  newPayment?: number;
  reason: string;
  documents?: File[];
  status: "pending" | "approved" | "rejected";
}

export function LoanModificationRequest({
  loanId,
  currentRate,
  currentTerm,
  currentPayment,
  onSubmit,
}: LoanModificationRequestProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [requestType, setRequestType] = useState<"rate_change" | "term_change" | "payment_change" | "combined">("rate_change");
  const [newRate, setNewRate] = useState(currentRate);
  const [newTerm, setNewTerm] = useState(currentTerm);
  const [newPayment, setNewPayment] = useState(currentPayment);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modifications, setModifications] = useState<ModificationRequest[]>([
    {
      loanId: "LN-2026-001",
      requestType: "rate_change",
      newRate: 5.5,
      reason: "Market rate reduction",
      status: "approved",
    },
  ]);

  const handleSubmitRequest = async () => {
    if (!reason.trim()) {
      toast.error("Please provide a reason for the modification");
      return;
    }

    setIsSubmitting(true);
    try {
      const request: ModificationRequest = {
        loanId,
        requestType,
        newRate: requestType === "rate_change" || requestType === "combined" ? newRate : undefined,
        newTerm: requestType === "term_change" || requestType === "combined" ? newTerm : undefined,
        newPayment: requestType === "payment_change" || requestType === "combined" ? newPayment : undefined,
        reason,
        status: "pending",
      };

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));

      setModifications([...modifications, request]);
      toast.success("Modification request submitted for underwriting review");
      setIsOpen(false);
      setReason("");
      onSubmit?.(request);
    } catch (error) {
      toast.error("Failed to submit modification request");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-100 text-green-700";
      case "rejected":
        return "bg-red-100 text-red-700";
      case "pending":
        return "bg-yellow-100 text-yellow-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle className="w-4 h-4" />;
      case "rejected":
        return <AlertCircle className="w-4 h-4" />;
      case "pending":
        return <Clock className="w-4 h-4" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Request Form Button */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Loan Modifications</h3>
        <Button onClick={() => setIsOpen(true)} className="gap-2">
          <FileText className="w-4 h-4" />
          Request Modification
        </Button>
      </div>

      {/* Modification Request Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Loan Modification</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Request Type Selection */}
            <div>
              <label className="text-sm font-medium mb-2 block">Modification Type</label>
              <select
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as any)}
                className="w-full px-3 py-2 border rounded-md text-sm"
              >
                <option value="rate_change">Interest Rate Change</option>
                <option value="term_change">Loan Term Change</option>
                <option value="payment_change">Payment Amount Change</option>
                <option value="combined">Combined Modifications</option>
              </select>
            </div>

            {/* Rate Change */}
            {(requestType === "rate_change" || requestType === "combined") && (
              <div>
                <label className="text-sm font-medium mb-2 block">
                  New Interest Rate (Current: {currentRate}%)
                </label>
                <input
                  type="number"
                  value={newRate}
                  onChange={(e) => setNewRate(parseFloat(e.target.value))}
                  step="0.01"
                  className="w-full px-3 py-2 border rounded-md text-sm"
                  placeholder="Enter new rate"
                />
              </div>
            )}

            {/* Term Change */}
            {(requestType === "term_change" || requestType === "combined") && (
              <div>
                <label className="text-sm font-medium mb-2 block">
                  New Loan Term in Months (Current: {currentTerm})
                </label>
                <input
                  type="number"
                  value={newTerm}
                  onChange={(e) => setNewTerm(parseInt(e.target.value))}
                  step="1"
                  className="w-full px-3 py-2 border rounded-md text-sm"
                  placeholder="Enter new term"
                />
              </div>
            )}

            {/* Payment Change */}
            {(requestType === "payment_change" || requestType === "combined") && (
              <div>
                <label className="text-sm font-medium mb-2 block">
                  New Monthly Payment (Current: ${currentPayment.toFixed(2)})
                </label>
                <input
                  type="number"
                  value={newPayment}
                  onChange={(e) => setNewPayment(parseFloat(e.target.value))}
                  step="0.01"
                  className="w-full px-3 py-2 border rounded-md text-sm"
                  placeholder="Enter new payment"
                />
              </div>
            )}

            {/* Reason */}
            <div>
              <label className="text-sm font-medium mb-2 block">Reason for Modification</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 border rounded-md text-sm"
                rows={3}
                placeholder="Explain the reason for this modification request..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitRequest} disabled={isSubmitting} className="gap-2">
              <Send className="w-4 h-4" />
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modification History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Modification History</CardTitle>
        </CardHeader>
        <CardContent>
          {modifications.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No modification requests yet</p>
          ) : (
            <div className="space-y-3">
              {modifications.map((mod, idx) => (
                <div key={idx} className="border rounded-lg p-3 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        {mod.requestType === "rate_change" && "Interest Rate Change"}
                        {mod.requestType === "term_change" && "Loan Term Change"}
                        {mod.requestType === "payment_change" && "Payment Amount Change"}
                        {mod.requestType === "combined" && "Combined Modifications"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">{mod.reason}</p>
                    </div>
                    <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full ${getStatusColor(mod.status)}`}>
                      {getStatusIcon(mod.status)}
                      {mod.status.charAt(0).toUpperCase() + mod.status.slice(1)}
                    </span>
                  </div>

                  {/* Modification Details */}
                  <div className="text-xs text-muted-foreground space-y-1">
                    {mod.newRate && <p>• New Rate: {mod.newRate}%</p>}
                    {mod.newTerm && <p>• New Term: {mod.newTerm} months</p>}
                    {mod.newPayment && <p>• New Payment: ${mod.newPayment.toFixed(2)}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
