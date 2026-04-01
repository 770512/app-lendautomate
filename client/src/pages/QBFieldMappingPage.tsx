/**
 * QBFieldMappingPage — QuickBooks Field Mapping UI
 * Sprint 281: tenant-configurable mapping screen for LendAutomate→QB field mappings.
 * Allows admins to define which LendAutomate fields map to which QB account codes and classes.
 * Sprint 312: AccountAutocomplete sub-component — Combobox-style input with live QB account search.
 * Sprint 313: QBFieldMappingPage uses AccountAutocomplete instead of plain text input.
 * Sprint 314: Refresh Accounts button — calls trpc.qb.refreshQBAccounts mutation.
 * Sprint 315: AccountAutocomplete shows accountType badge in each dropdown option.
 */
import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Save, RotateCcw, ArrowLeft, RefreshCw, ChevronDown } from "lucide-react";
import { Link } from "wouter";
import { PageHelpButton } from "@/components/PageHelpButton";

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
  accountId?: string;
}

interface QBAccount {
  id: number;
  accountId: string;
  name: string;
  accountType: string | null;
  accountSubType: string | null;
  fullyQualifiedName: string | null;
  active: boolean | null;
  fetchedAt: number;
  tenantId: string;
}

// ─── Sprint 312: AccountAutocomplete sub-component ────────────────────────────
// Sprint 312: AccountAutocomplete — Combobox-style input that calls
// trpc.qb.listQBAccounts with a debounced search term and displays matching
// account names. Sprint 315: each option shows an accountType badge.
function AccountAutocomplete({
  value,
  accountId,
  onChange,
  placeholder = "Search accounts…",
}: {
  value: string;
  accountId?: string;
  onChange: (code: string, id: string) => void;
  placeholder?: string;
}) {
  // Sprint 312: local search state with debounce
  const [search, setSearch] = useState(value);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Sprint 312: debounce the search query to avoid excessive tRPC calls
  function handleInput(val: string) {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setQuery(val), 250);
    setOpen(true);
  }

  // Sprint 312: call trpc.qb.listQBAccounts with the debounced search term
  const { data: accounts = [] } = trpc.qb.listQBAccounts.useQuery(
    { search: query || undefined },
    { enabled: open }
  );

  function handleSelect(acct: QBAccount) {
    setSearch(acct.name);
    onChange(acct.accountId, acct.accountId);
    setOpen(false);
  }

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex justify-end"><PageHelpButton /></div>
      <div className="flex items-center gap-1">
        <Input
          value={search}
          onChange={(e) => handleInput(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="h-8 text-sm pr-7"
        />
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground absolute right-2 pointer-events-none" />
      </div>
      {/* Sprint 312: dropdown list of matching accounts */}
      {open && accounts.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-md max-h-52 overflow-y-auto">
          {accounts.map((acct) => (
            <button
              key={acct.accountId}
              type="button"
              className="w-full flex items-center justify-between px-3 py-1.5 text-sm hover:bg-accent text-left gap-2"
              onMouseDown={() => handleSelect(acct)}
            >
              <span className="truncate">{acct.name}</span>
              {/* Sprint 315: accountType badge alongside the account name */}
              {acct.accountType && (
                <Badge variant="secondary" className="text-[10px] shrink-0">
                  {acct.accountType}
                </Badge>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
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
          accountId: (r as MappingRow).accountId ?? "",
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

  // Sprint 314: Refresh Accounts button — calls trpc.qb.refreshQBAccounts mutation
  const refreshMutation = trpc.qb.refreshQBAccounts.useMutation({
    onSuccess: (data) => toast.success(`Refreshed ${data.refreshed} QB account(s)`),
    onError: (err) => toast.error(err.message),
  });

  function handleSave() {
    saveMutation.mutate({ mappings: rows });
  }

  function handleReset() {
    resetMutation.mutate(undefined, {
      onSuccess: () => {
        setRows(
          Object.keys(FIELD_LABELS).map((fieldName) => ({
            fieldName,
            qbAccountCode: "",
            qbClassName: "",
            accountId: "",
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

  // Sprint 313: update row with accountId from AccountAutocomplete selection
  function updateRowAccountId(fieldName: string, code: string, id: string) {
    setRows((prev) =>
      prev.map((r) =>
        r.fieldName === fieldName ? { ...r, qbAccountCode: code, accountId: id } : r
      )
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
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg">QuickBooks Field Mapping</CardTitle>
              {/* Sprint 282: description of the LendAutomate Field column */}
              <CardDescription className="mt-1">
                Map each <strong>LendAutomate Field</strong> to the corresponding QuickBooks Account
                and Class. These mappings replace hard-coded defaults and apply to all sync
                operations (invoices, payments, and customer records).
              </CardDescription>
            </div>
            {/* Sprint 314: Refresh Accounts button — fetches latest QB chart of accounts */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => refreshMutation.mutate()}
              disabled={refreshMutation.isPending}
              className="gap-1 shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshMutation.isPending ? "animate-spin" : ""}`} />
              {refreshMutation.isPending ? "Refreshing…" : "Refresh Accounts"}
            </Button>
          </div>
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
                      {/* Sprint 313: QB Account column now uses AccountAutocomplete */}
                      <th className="text-left py-2 pr-4 font-medium w-1/3">QB Account</th>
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
                        {/* Sprint 313: AccountAutocomplete replaces plain text input for accountCode */}
                        <td className="py-2 pr-4">
                          <AccountAutocomplete
                            value={row.qbAccountCode}
                            accountId={row.accountId}
                            onChange={(code, id) => updateRowAccountId(row.fieldName, code, id)}
                            placeholder="Search QB accounts…"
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
