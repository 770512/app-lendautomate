/**
 * QBFieldMappingPage — QuickBooks Field Mapping UI
 * Sprint 281: tenant-configurable mapping screen for LendAutomate→QB field mappings.
 * Allows admins to define which LendAutomate fields map to which QB account codes and classes.
 */
import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Save, RotateCcw, ArrowLeft } from "lucide-react";
import { Link } from "wouter";

// Sprint 281: human-readable labels for LendAutomate field names
const FIELD_LABELS: Record<string, string> = {
  loanAmount: "Loan Amount",
  originationFee: "Origination Fee",
  interestIncome: "Interest Income",
  servicingFee: "Servicing Fee",
  lateFee: "Late Fee",
  escrowTaxes: "Escrow — Taxes",
  escrowInsurance: "Escrow — Insurance",
  principalPayment: "Principal Payment",
};

interface MappingRow {
  fieldName: string;
  qbAccountCode: string;
  qbClassName: string;
}

export default function QBFieldMappingPage() {
  // Sprint 282: fetch current mapping via trpc.qb.getMapping
  const { data: serverMapping, isLoading } = trpc.qb.getMapping.useQuery();
  // Sprint 283: local editable state for QB Account Code and QB Class inputs
  const [rows, setRows] = useState<MappingRow[]>([]);

  useEffect(() => {
    if (serverMapping) {
      setRows(
        serverMapping.map((r) => ({
          fieldName: r.fieldName,
          qbAccountCode: r.qbAccountCode,
          qbClassName: r.qbClassName,
        }))
      );
    }
  }, [serverMapping]);

  // Sprint 284: Save button — calls trpc.qb.saveMapping mutation
  const saveMutation = trpc.qb.saveMapping.useMutation({
    onSuccess: (data) => toast.success(`Saved ${data.saved} field mapping(s)`),
    onError: (err) => toast.error(err.message),
  });

  // Sprint 284: Reset button — calls trpc.qb.resetMapping mutation
  const resetMutation = trpc.qb.resetMapping.useMutation({
    onSuccess: () => {
      toast.success("Field mappings reset to defaults");
    },
    onError: (err) => toast.error(err.message),
  });

  function handleSave() {
    saveMutation.mutate({ mappings: rows });
  }

  function handleReset() {
    resetMutation.mutate(undefined, {
      onSuccess: () => {
        // Revert local state to defaults immediately
        setRows(
          Object.keys(FIELD_LABELS).map((fieldName) => ({
            fieldName,
            qbAccountCode: "",
            qbClassName: "",
          }))
        );
      },
    });
  }

  function updateRow(fieldName: string, key: "qbAccountCode" | "qbClassName", value: string) {
    setRows((prev) =>
      prev.map((r) => (r.fieldName === fieldName ? { ...r, [key]: value } : r))
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/integrations">
          <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to Integrations
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">QuickBooks Field Mapping</CardTitle>
          {/* Sprint 282: description of the LendAutomate Field column */}
          <CardDescription>
            Map each <strong>LendAutomate Field</strong> to the corresponding QuickBooks Account
            Code and Class. These mappings replace hard-coded defaults and apply to all sync
            operations (invoices, payments, and customer records).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading mappings…</p>
          ) : (
            <>
              {/* Sprint 282: mapping table with LendAutomate Field column */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground text-xs">
                      <th className="text-left py-2 pr-4 font-medium w-1/3">LendAutomate Field</th>
                      {/* Sprint 283: QB Account Code column */}
                      <th className="text-left py-2 pr-4 font-medium w-1/3">QB Account Code</th>
                      {/* Sprint 283: QB Class column */}
                      <th className="text-left py-2 font-medium w-1/3">QB Class</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.fieldName} className="border-b last:border-0">
                        <td className="py-2 pr-4 font-medium text-foreground">
                          {FIELD_LABELS[row.fieldName] ?? row.fieldName}
                        </td>
                        {/* Sprint 283: QB Account Code input */}
                        <td className="py-2 pr-4">
                          <Input
                            value={row.qbAccountCode}
                            onChange={(e) => updateRow(row.fieldName, "qbAccountCode", e.target.value)}
                            placeholder="e.g. 4000"
                            className="h-8 text-sm"
                          />
                        </td>
                        {/* Sprint 283: QB Class input */}
                        <td className="py-2">
                          <Input
                            value={row.qbClassName}
                            onChange={(e) => updateRow(row.fieldName, "qbClassName", e.target.value)}
                            placeholder="e.g. Income"
                            className="h-8 text-sm"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Sprint 284: Save and Reset buttons */}
              <div className="flex gap-2 pt-4">
                <Button
                  onClick={handleSave}
                  disabled={saveMutation.isPending}
                  className="gap-1"
                >
                  <Save className="h-4 w-4" />
                  {saveMutation.isPending ? "Saving…" : "Save Mappings"}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleReset}
                  disabled={resetMutation.isPending}
                  className="gap-1"
                >
                  <RotateCcw className="h-4 w-4" />
                  {resetMutation.isPending ? "Resetting…" : "Reset to Defaults"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
