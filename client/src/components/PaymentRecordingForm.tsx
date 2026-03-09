import { useState } from "react";
import { useForm } from "react-hook-form";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface PaymentRecordingFormProps {
  loanId: number;
  loanNumber: string;
  currentBalance: number;
  nextPaymentDue: number;
  nextPaymentDate: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

type PaymentFormData = {
  amount: string;
  paymentMethod: "check" | "ach" | "wire" | "cash" | "credit_card";
  paymentDate: string;
  referenceNumber: string;
  notes: string;
};

export function PaymentRecordingForm({
  loanId,
  loanNumber,
  currentBalance,
  nextPaymentDue,
  nextPaymentDate,
  open,
  onOpenChange,
  onSuccess,
}: PaymentRecordingFormProps) {
  const { register, handleSubmit, formState: { errors }, reset, watch } = useForm<PaymentFormData>({
    defaultValues: {
      amount: nextPaymentDue.toString(),
      paymentMethod: "check",
      paymentDate: new Date().toISOString().split("T")[0],
      referenceNumber: "",
      notes: "",
    },
  });

  const amount = watch("amount");
  const paymentAmount = parseFloat(amount) || 0;
  const isOverpayment = paymentAmount > nextPaymentDue;
  const isUnderpayment = paymentAmount < nextPaymentDue && paymentAmount > 0;

  const utils = trpc.useUtils();
  const postPaymentMutation = trpc.servicing.postPayment.useMutation({
    onSuccess: () => {
      toast.success("Payment recorded successfully");
      utils.servicing.getLoan.invalidate({ loanId });
      utils.servicing.getPaymentHistory.invalidate({ loanId });
      reset();
      onOpenChange(false);
      onSuccess?.();
    },
    onError: (error) => {
      toast.error(error.message || "Failed to record payment");
    },
  });

  const onSubmit = (data: PaymentFormData) => {
    const paymentAmount = parseFloat(data.amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    postPaymentMutation.mutate({
      loanId,
      amount: paymentAmount,
      paymentMethod: data.paymentMethod,
      paymentDate: new Date(data.paymentDate),
      referenceNumber: data.referenceNumber || undefined,
      notes: data.notes || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Loan: {loanNumber} · Balance: ${currentBalance.toLocaleString("en-US", { maximumFractionDigits: 2 })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Payment Amount *</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                className="pl-7"
                {...register("amount", { required: "Amount is required" })}
              />
            </div>
            {errors.amount && <p className="text-xs text-red-600">{errors.amount.message}</p>}
            <div className="text-xs text-muted-foreground space-y-1 mt-2">
              <p>Next Payment Due: ${nextPaymentDue.toLocaleString("en-US", { maximumFractionDigits: 2 })}</p>
              <p>Due Date: {new Date(nextPaymentDate).toLocaleDateString()}</p>
              {isOverpayment && (
                <p className="text-green-600 font-medium">
                  Overpayment: ${(paymentAmount - nextPaymentDue).toLocaleString("en-US", { maximumFractionDigits: 2 })} will be applied to principal
                </p>
              )}
              {isUnderpayment && (
                <p className="text-orange-600 font-medium">
                  Underpayment: ${(nextPaymentDue - paymentAmount).toLocaleString("en-US", { maximumFractionDigits: 2 })} remaining
                </p>
              )}
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-2">
            <Label htmlFor="paymentMethod">Payment Method *</Label>
            <Select defaultValue="check" onValueChange={(value) => register("paymentMethod").onChange({ target: { value } })}>
              <SelectTrigger id="paymentMethod">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="check">Check</SelectItem>
                <SelectItem value="ach">ACH Transfer</SelectItem>
                <SelectItem value="wire">Wire Transfer</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="credit_card">Credit Card</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Payment Date */}
          <div className="space-y-2">
            <Label htmlFor="paymentDate">Payment Date *</Label>
            <Input
              id="paymentDate"
              type="date"
              {...register("paymentDate", { required: "Payment date is required" })}
            />
            {errors.paymentDate && <p className="text-xs text-red-600">{errors.paymentDate.message}</p>}
          </div>

          {/* Reference Number */}
          <div className="space-y-2">
            <Label htmlFor="referenceNumber">Reference Number (Check #, Wire Ref, etc.)</Label>
            <Input
              id="referenceNumber"
              placeholder="e.g., CHK-12345"
              {...register("referenceNumber")}
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Add any additional notes about this payment..."
              className="resize-none"
              rows={3}
              {...register("notes")}
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={postPaymentMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={postPaymentMutation.isPending}
            >
              {postPaymentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Record Payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default PaymentRecordingForm;
