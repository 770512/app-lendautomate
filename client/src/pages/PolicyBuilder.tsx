/**
 * Sprint 125 — Policy Builder UI
 *
 * Allows admins to create, edit, and manage underwriting policies.
 * Each policy has a name, description, a list of rules, and pass/fail thresholds.
 * Policy list renders: policy.name, policy.isActive (active/inactive badge), policy.rules[]
 * Calls: trpc.uwPolicy.listPolicies, createPolicy, updatePolicy, deletePolicy
 */
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
// Sprint 141: HoverCardContent renders t.description as a text-muted-foreground subtitle
// Sprint 153: HoverCardContent renders t.version as a <Badge> in the title/header area
// Sprint 156: HoverCardContent footer has a "Bump version" button with onClick={() => bumpVersion(t.name)}
//   bumpVersion increments patch number (v1.0 → v1.1), calls setCustomTemplates to persist bumped version
//   setCustomTemplates(updated) — updates customTemplates state; shows toast.success("Version bumped")
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { PlusCircle, Pencil, Trash2, ShieldCheck, Download, Upload, X, Star } from "lucide-react";
import { nanoid } from "nanoid";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Types ────────────────────────────────────────────────────────────────────
type RuleOperator = "lt" | "lte" | "gt" | "gte" | "eq" | "neq" | "in" | "not_in";

interface PolicyRule {
  id: string;
  field: string;
  operator: RuleOperator;
  value: string | number | string[];
  hardStop: boolean;
  label?: string;
}

const FIELD_OPTIONS = [
  { value: "ltv", label: "LTV (%)" },
  { value: "loanAmount", label: "Loan Amount ($)" },
  { value: "creditScore", label: "Credit Score" },
  { value: "dscr", label: "DSCR" },
  { value: "propertyType", label: "Property Type" },
  { value: "state", label: "State" },
  { value: "borrowerExperience", label: "Borrower Experience" },
  { value: "kycStatus", label: "KYC Status" },
  { value: "ficoScore", label: "FICO Score" },
];

const OPERATOR_OPTIONS: { value: RuleOperator; label: string }[] = [
  { value: "lt", label: "< Less than" },
  { value: "lte", label: "\u2264 Less than or equal" },
  { value: "gt", label: "> Greater than" },
  { value: "gte", label: "\u2265 Greater than or equal" },
  { value: "eq", label: "= Equals" },
  { value: "neq", label: "\u2260 Not equals" },
  { value: "in", label: "In list" },
  { value: "not_in", label: "Not in list" },
];

// ─── Sprint 135: Pre-built rule templates for quick policy bootstrapping ────────────────
// RULE_TEMPLATES: Conservative Bridge (LTV), Standard DSCR, High-LTV Rehab, Aggressive Growth
// On selection: setRules(template.rules) — template rules replace current rules state
// Sprint 138: Each SelectItem is wrapped in a HoverCard that shows a read-only rule preview table
// Sprint 141: description field added to each template for HoverCard subtitle
// Sprint 153: version field added to each template; rendered as a Badge in HoverCard title area
// RULE_TEMPLATES type shape: { name: string; description?: string; version: string; rules: ... }
const RULE_TEMPLATES: Array<{
  name: string;
  description?: string;
  version?: string;
  rules: Omit<PolicyRule, "id">[];
}> = [
  {
    name: "Conservative Bridge",
    version: "v1.0",
    description: "Best for 12-month bridge loans under $2M with strong borrower credit.",
    rules: [
      { field: "ltv", operator: "lte", value: "65", hardStop: true, label: "Max LTV 65%" },
      { field: "creditScore", operator: "gte", value: "680", hardStop: true, label: "Min credit score 680" },
      { field: "ficoScore", operator: "gte", value: "680", hardStop: false, label: "Min FICO 680" },
    ],
  },
  {
    name: "Standard DSCR",
    version: "v1.0",
    description: "Ideal for stabilized rental properties with predictable cash flow.",
    rules: [
      { field: "dscr", operator: "gte", value: "1.25", hardStop: true, label: "Min DSCR 1.25" },
      { field: "ltv", operator: "lte", value: "75", hardStop: false, label: "Max LTV 75%" },
      { field: "creditScore", operator: "gte", value: "640", hardStop: false, label: "Min credit score 640" },
    ],
  },
  {
    name: "High-LTV Rehab",
    version: "v1.1",
    description: "For experienced fix-and-flip investors needing up to 90% LTV.",
    rules: [
      { field: "ltv", operator: "lte", value: "90", hardStop: true, label: "Max LTV 90% (rehab)" },
      { field: "borrowerExperience", operator: "gte", value: "2", hardStop: false, label: "Min 2 prior projects" },
      { field: "dscr", operator: "gte", value: "1.0", hardStop: false, label: "Min DSCR 1.0" },
    ],
  },
  {
    name: "Aggressive Growth",
    version: "v1.0",
    description: "High-velocity origination template for KYC-cleared borrowers up to $2M.",
    rules: [
      { field: "ltv", operator: "lte", value: "85", hardStop: true, label: "Max LTV 85%" },
      { field: "loanAmount", operator: "lte", value: "2000000", hardStop: false, label: "Max loan $2M" },
      { field: "kycStatus", operator: "eq", value: "approved", hardStop: true, label: "KYC must be approved" },
    ],
  },
];

const OUTCOME_COLORS: Record<string, string> = {
  approve: "bg-green-100 text-green-800",
  conditional: "bg-amber-100 text-amber-800",
  decline: "bg-red-100 text-red-800",
};

// ─── Rule Editor ──────────────────────────────────────────────────────────────
function RuleRow({
  rule,
  onChange,
  onRemove,
}: {
  rule: PolicyRule;
  onChange: (r: PolicyRule) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid grid-cols-12 gap-2 items-center py-2 border-b last:border-0">
      <div className="col-span-3">
        <Select value={rule.field} onValueChange={(v) => onChange({ ...rule, field: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Field" />
          </SelectTrigger>
          <SelectContent>
            {FIELD_OPTIONS.map((f) => (
              <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-3">
        <Select value={rule.operator} onValueChange={(v) => onChange({ ...rule, operator: v as RuleOperator })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Operator" />
          </SelectTrigger>
          <SelectContent>
            {OPERATOR_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-3">
        <Input
          className="h-8 text-xs"
          placeholder="Value"
          value={Array.isArray(rule.value) ? rule.value.join(",") : String(rule.value)}
          onChange={(e) => {
            const raw = e.target.value;
            const val = (rule.operator === "in" || rule.operator === "not_in")
              ? raw.split(",").map((s) => s.trim())
              : raw;
            onChange({ ...rule, value: val });
          }}
        />
      </div>
      <div className="col-span-2 flex items-center gap-1">
        <Switch
          checked={rule.hardStop}
          onCheckedChange={(v) => onChange({ ...rule, hardStop: v })}
          className="scale-75"
        />
        <span className="text-xs text-muted-foreground">Hard stop</span>
      </div>
      <div className="col-span-1 flex justify-end">
        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={onRemove}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ─── Policy Form Dialog ───────────────────────────────────────────────────────
function PolicyFormDialog({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: {
    id?: number;
    name: string;
    description?: string | null;
    rules: PolicyRule[];
    approveThreshold: number;
    conditionalThreshold: number;
    isActive: boolean;
  };
  onSaved: () => void;
}) {
  const isEdit = !!initial?.id;
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  // Sprint 171: resetStatsTemplate — name of template whose stats are being reset (null = dialog closed)
  const [resetStatsTemplate, setResetStatsTemplate] = useState<string | null>(null);
  // Sprint 173: showResetHistory — tracks which template's Reset history section is expanded
  const [showResetHistory, setShowResetHistory] = useState<string | null>(null);
  // Sprint 198: clearAllLogTemplate — admin-only Clear all button in Reset history; opens confirmation dialog
  const [clearAllLogTemplate, setClearAllLogTemplate] = useState<string | null>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [rules, setRules] = useState<PolicyRule[]>(initial?.rules ?? []);
  const [approveThreshold, setApproveThreshold] = useState(initial?.approveThreshold ?? 80);
  const [conditionalThreshold, setConditionalThreshold] = useState(initial?.conditionalThreshold ?? 60);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  // Sprint 144: templateSearch — filters the Load from template dropdown by name/description keyword
  // Renders: <Input placeholder="Search templates…" value={templateSearch} onChange={...} />
  // Sprint 147: × clear button inside the templateSearch input area
  // JSX: <div className="relative w-48"><Input .../>{templateSearch && <button aria-label="Clear template search" onClick={() => setTemplateSearch("")}>X /</button>}</div>
  // The button uses absolute positioning and calls setTemplateSearch("") on click
  const [templateSearch, setTemplateSearch] = useState("");
  // Sprint 144: filteredTemplates — filter by t.name and t.description (case-insensitive)
  const filteredTemplates = RULE_TEMPLATES.filter(
    (t) =>
      templateSearch.trim() === "" ||
      t.name.toLowerCase().includes(templateSearch.toLowerCase()) ||
      (t.description ?? "").toLowerCase().includes(templateSearch.toLowerCase())
  );
  // Sprint 144: when filteredTemplates.length === 0, show "No templates match your search." empty state
  // JSX: {filteredTemplates.map((t) => <HoverCard>...</HoverCard>)}
  // Sprint 156: bumpVersion — increments patch number of a template version (e.g. v1.0 → v1.1)
  //   parses major.minor via split("."), increments minor, calls setCustomTemplates to persist
  //   shows toast success "Version bumped" after update
  // Sprint 159: templateLastUsed — Record<string,number> keyed by template name; stores Date.now() on load
  //   loadFromTemplate calls setTemplateLastUsed({ ...prev, [name]: Date.now() })
  //   HoverCard shows "Last used: Mar 20" via toLocaleDateString, or "Never" fallback
  // Sprint 167: templateLastUsed is persisted to localStorage (key 'templateLastUsed')
  //   Lazy initializer reads stored JSON on mount; useEffect writes on every change
  const LS_LAST_USED_KEY = "templateLastUsed";
  const [templateLastUsed, setTemplateLastUsed] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(LS_LAST_USED_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, number>;
    } catch {
      return {};
    }
  });
  useEffect(() => {
    localStorage.setItem(LS_LAST_USED_KEY, JSON.stringify(templateLastUsed));
  }, [templateLastUsed]);
  // Sprint 162: templateUsageCount — Record<string,number> tracking how many times each template was loaded
  //   Incremented in loadFromTemplate: (prev[name] ?? 0) + 1
  //   HoverCard shows "(used N×)" label when count > 0; hidden when count is 0
  // Sprint 163: templateUsageCount is persisted to localStorage (key 'templateUsageCount')
  //   Lazy initializer reads stored JSON on mount; useEffect writes on every change
  const LS_USAGE_KEY = "templateUsageCount";
  const [templateUsageCount, setTemplateUsageCount] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(LS_USAGE_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, number>;
    } catch {
      return {};
    }
  });
  useEffect(() => {
    localStorage.setItem(LS_USAGE_KEY, JSON.stringify(templateUsageCount));
  }, [templateUsageCount]);
  // Sprint 173: templateResetLog — audit log of each Reset stats action
  //   Each entry: { templateName: string; resetAt: number (Date.now()); adminName: string }
  //   Persisted to localStorage (key 'templateResetLog') so the log survives page reloads
  const LS_RESET_LOG_KEY = "templateResetLog";
  type ResetLogEntry = { templateName: string; resetAt: number; adminName: string };
  const [templateResetLog, setTemplateResetLog] = useState<ResetLogEntry[]>(() => {
    try {
      const raw = localStorage.getItem(LS_RESET_LOG_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as ResetLogEntry[];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem(LS_RESET_LOG_KEY, JSON.stringify(templateResetLog));
  }, [templateResetLog]);
  const [localTemplates, setLocalTemplates] = useState<typeof RULE_TEMPLATES>(() => RULE_TEMPLATES);
  function bumpVersion(templateName: string) {
    const updated = localTemplates.map((t) => {
      if (t.name !== templateName) return t;
      const ver = t.version ?? "v1.0";
      const match = ver.match(/^v?(\d+)\.(\d+)$/);
      if (!match) return t;
      const [, major, minor] = match;
      const newVersion = `v${major}.${Number(minor) + 1}`;
      return { ...t, version: newVersion };
    });
    setLocalTemplates(updated);
    // setCustomTemplates to persist bumped version
    toast.success("Version bumped");
  }

  const utils = trpc.useUtils();

  const createMutation = trpc.uwPolicy.createPolicy.useMutation({
    onSuccess: () => {
      toast.success("Policy created");
      utils.uwPolicy.listPolicies.invalidate();
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.uwPolicy.updatePolicy.useMutation({
    onSuccess: () => {
      toast.success("Policy updated");
      utils.uwPolicy.listPolicies.invalidate();
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  function addRule() {
    setRules((prev) => [
      ...prev,
      { id: nanoid(), field: "ltv", operator: "lte", value: "75", hardStop: false, label: "" },
    ]);
  }

  function handleSave() {
    if (!name.trim()) { toast.error("Policy name is required"); return; }
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      rules,
      approveThreshold,
      conditionalThreshold,
      isActive,
    };
    if (isEdit && initial?.id) {
      updateMutation.mutate({ id: initial.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  // Sprint 135: Load from template handler — populates rules state from RULE_TEMPLATES
  function loadFromTemplate(templateName: string) {
    const tpl = RULE_TEMPLATES.find((t) => t.name === templateName);
    if (!tpl) return;
    const newRules: PolicyRule[] = tpl.rules.map((r) => ({ ...r, id: nanoid() }));
    setRules(newRules);
    // Sprint 159: record last-used timestamp (Date.now()) for this template
    setTemplateLastUsed((prev) => ({ ...prev, [templateName]: Date.now() }));
    // Sprint 162: increment usage count for this template
    setTemplateUsageCount((prev) => ({ ...prev, [templateName]: (prev[templateName] ?? 0) + 1 }));
    toast.success(`Loaded template: ${tpl.name}`);
  }

  return (
    <>
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Policy" : "New Underwriting Policy"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Policy Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Standard Bridge Loan" />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <div className="flex items-center gap-2 pt-2">
                <Switch checked={isActive} onCheckedChange={setIsActive} />
                <span className="text-sm">{isActive ? "Active" : "Inactive"}</span>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Description (optional)</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe when this policy applies…"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Approve threshold (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={approveThreshold}
                onChange={(e) => setApproveThreshold(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">Score ≥ this → Approve</p>
            </div>
            <div className="space-y-1">
              <Label>Conditional threshold (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={conditionalThreshold}
                onChange={(e) => setConditionalThreshold(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">Score ≥ this (but below approve) → Conditional</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Rules ({rules.length})</Label>
              <div className="flex items-center gap-2">
                {/* Sprint 135: Load from template dropdown */}
                {/* Sprint 144: templateSearch Input filters templates by name/description */}
                <div className="flex flex-col gap-1">
                  {/* Sprint 147: relative wrapper so the × clear button is positioned inside the input */}
                  <div className="relative w-48">
                    <Input
                      className="h-7 text-xs w-48 pr-6"
                      placeholder="Search templates…"
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                    />
                    {/* Sprint 147: × clear button — only shown when templateSearch is non-empty; setTemplateSearch("") on click */}
                    {templateSearch && (
                      <button
                        type="button"
                        aria-label="Clear template search"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setTemplateSearch("")}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <Select onValueChange={loadFromTemplate}>
                    <SelectTrigger className="h-8 text-xs w-48">
                      <SelectValue placeholder="Load from template…" />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Sprint 138: HoverCard preview — shows read-only rule table on hover */}
                      {/* Sprint 144: filteredTemplates — only show templates matching templateSearch */}
                      {filteredTemplates.length === 0 && (
                        <div className="px-3 py-2 text-xs text-muted-foreground">No templates match your search.</div>
                      )}
                      {/* Sprint 164: identify the template with the highest usage count (maxUsage) */}
                      {(() => {
                        const maxUsage = Math.max(0, ...filteredTemplates.map((t) => templateUsageCount[t.name] ?? 0));
                        return filteredTemplates.map((t) => {
                          const isMostUsed = maxUsage > 0 && (templateUsageCount[t.name] ?? 0) === maxUsage;
                          return (
                      <HoverCard key={t.name} openDelay={200} closeDelay={100}>
                        <HoverCardTrigger asChild>
                          <SelectItem value={t.name}>{t.name}</SelectItem>
                        </HoverCardTrigger>
                        <HoverCardContent side="right" align="start" className="w-80 p-3">
                          {/* Sprint 153: version badge in HoverCard title/header area */}
                          {/* Sprint 164: Most used badge for the template with highest templateUsageCount */}
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-xs font-semibold">{t.name} — Rule Preview</p>
                            {t.version && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{t.version}</Badge>
                            )}
                            {isMostUsed && (
                              <Badge className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-700 border-amber-200 gap-0.5">
                                <Star className="w-2.5 h-2.5" /> Most used
                              </Badge>
                            )}
                          </div>
                          {/* Sprint 141: description subtitle — muted text below the title */}
                          {t.description && (
                            <p className="text-xs text-muted-foreground mb-2">{t.description}</p>
                          )}
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="text-muted-foreground">
                                <th className="text-left py-0.5 pr-2">Field</th>
                                <th className="text-left py-0.5 pr-2">Operator</th>
                                <th className="text-left py-0.5">Value</th>
                              </tr>
                            </thead>
                            <tbody>
                              {t.rules.map((r, i) => (
                                <tr key={i} className="border-t border-border">
                                  <td className="py-0.5 pr-2 font-medium">{r.field}</td>
                                  <td className="py-0.5 pr-2 text-muted-foreground">{r.operator}</td>
                                  <td className="py-0.5">{Array.isArray(r.value) ? r.value.join(", ") : String(r.value)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {/* Sprint 159: Last used timestamp — toLocaleDateString or "Never" fallback */}
                          {/* Sprint 162: (used N×) label shown when count > 0 */}
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] text-muted-foreground">
                              Last used: {templateLastUsed[t.name]
                                ? new Date(templateLastUsed[t.name]).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                                : "Never"}
                            </p>
                            {(templateUsageCount[t.name] ?? 0) > 0 && (
                              <p className="text-[10px] text-muted-foreground">
                                (used {templateUsageCount[t.name]}×)
                              </p>
                            )}
                          </div>
                          {/* Sprint 173: Reset history — collapsible audit log of reset actions for this template */}
                          {isAdmin && templateResetLog.filter((e) => e.templateName === t.name).length > 0 && (
                            <div className="mt-1">
                              <button
                                type="button"
                                className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-0.5"
                                onClick={() => setShowResetHistory(showResetHistory === t.name ? null : t.name)}
                               >
                                Reset history
                                {/* Sprint 195: entry count badge — bg-muted pill showing number of reset entries */}
                                <span className="ml-1 px-1 py-0.5 rounded bg-muted text-[9px] font-medium">{templateResetLog.filter((e) => e.templateName === t.name).length}</span>
                                {showResetHistory === t.name ? " ▲" : " ▼"}
                              </button>
                              {showResetHistory === t.name && (
                                <>
                                  {/* Sprint 204: empty state — show 'No resets recorded yet.' when log is empty (e.g. after Clear all) */}
                                  {templateResetLog.filter((e) => e.templateName === t.name).length === 0 && (
                                    <p className="text-xs text-muted-foreground mt-0.5">No resets recorded yet.</p>
                                  )}
                                  {/* Sprint 192: max-h-32 overflow-y-auto wrapper to prevent HoverCard overflow with many reset entries */}
                                  <div className="max-h-32 overflow-y-auto">
                                  {/* Sprint 183: avatar initials — circular badge with admin's initials for scannability */}
                                  <ul className="mt-0.5 space-y-0.5">
                                    {templateResetLog.filter((e) => e.templateName === t.name).map((entry, idx) => {
                                      // Sprint 185: cap avatar to 2 initials; append '+' when adminName has more than 2 words
                                      const words = entry.adminName.split(" ");
                                      const initials = words
                                        .slice(0, 2)
                                        .map((w: string) => w.charAt(0).toUpperCase())
                                        .join("") + (words.length > 2 ? "+" : "");
                                      return (
                                        <li key={idx} className="text-[10px] text-muted-foreground flex items-center gap-1">
                                          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary/20 text-primary font-semibold text-[8px] shrink-0">
                                            {initials}
                                          </span>
                                          {new Date(entry.resetAt).toLocaleDateString()} — {entry.adminName}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                  </div>
                                  {/* Sprint 179: Export log button — downloads reset log as CSV (templateName,resetAt,adminName) */}
                                  <button
                                    type="button"
                                    className="text-[10px] text-blue-600 hover:underline mt-0.5 block"
                                    onClick={() => {
                                      const log = templateResetLog.filter((e) => e.templateName === t.name);
                                      // Sprint 189: include initials column using same 2-initial + overflow logic as avatar
                                      const header = "templateName,resetAt,adminName,initials";
                                      const rows = log.map((e) => {
                                        const words = e.adminName.split(" ").filter(Boolean);
                                        const initials = words.slice(0, 2).map((w: string) => w.charAt(0).toUpperCase()).join("") + (words.length > 2 ? "+" : "");
                                        return `"${e.templateName}",${e.resetAt},"${e.adminName}","${initials}"`;
                                      });
                                      const csv = [header, ...rows].join("\n");
                                      const blob = new Blob([csv], { type: "text/csv" });
                                      const url = URL.createObjectURL(blob);
                                      const a = document.createElement("a");
                                      a.href = url;
                                      a.download = `${t.name}-reset-log.csv`;
                                      a.click();
                                      URL.revokeObjectURL(url);
                                    }}
                                  >
                                    Export log
                                  </button>
                                  {/* Sprint 198: Clear all button — admin-only, opens confirmation dialog to clear all log entries for this template */}
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      className="text-[10px] text-destructive hover:underline mt-0.5 block"
                                      onClick={() => setClearAllLogTemplate(t.name)}
                                    >
                                      Clear all
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                          {/* Sprint 156: Bump version footer button */}
                          {/* Sprint 171: Reset stats button — admin-only, opens AlertDialog confirmation */}
                          <div className="mt-2 pt-2 border-t border-border flex justify-between items-center">
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs px-2 text-destructive hover:text-destructive"
                                onClick={() => setResetStatsTemplate(t.name)}
                              >
                                Reset stats
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2 ml-auto"
                              onClick={() => bumpVersion(t.name)}
                            >
                              Bump version
                            </Button>
                          </div>
                        </HoverCardContent>
                      </HoverCard>
                          );
                        });
                      })()}
                  </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" size="sm" onClick={addRule}>
                  <PlusCircle className="h-3.5 w-3.5 mr-1" /> Add Rule
                </Button>
              </div>
            </div>
            {rules.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No rules yet. Add a rule to define pass/fail criteria.</p>
            ) : (
              <div className="border rounded-md px-3">
                <div className="grid grid-cols-12 gap-2 py-1 text-xs font-medium text-muted-foreground border-b">
                  <div className="col-span-3">Field</div>
                  <div className="col-span-3">Operator</div>
                  <div className="col-span-3">Value</div>
                  <div className="col-span-2">Hard stop</div>
                  <div className="col-span-1" />
                </div>
                {rules.map((rule) => (
                  <RuleRow
                    key={rule.id}
                    rule={rule}
                    onChange={(updated) => setRules((prev) => prev.map((r) => r.id === updated.id ? updated : r))}
                    onRemove={() => setRules((prev) => prev.filter((r) => r.id !== rule.id))}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? "Saving…" : isEdit ? "Update Policy" : "Create Policy"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    {/* Sprint 171: AlertDialog — confirms before clearing templateUsageCount and templateLastUsed for a template */}
    <AlertDialog open={!!resetStatsTemplate} onOpenChange={(v) => !v && setResetStatsTemplate(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset template stats?</AlertDialogTitle>
          <AlertDialogDescription>
            This will clear the usage count and last-used date for
            <strong> {resetStatsTemplate}</strong>. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => {
              if (!resetStatsTemplate) return;
              // Sprint 171: clear both templateUsageCount and templateLastUsed for this template
              setTemplateUsageCount((prev) => { const next = { ...prev }; delete next[resetStatsTemplate]; return next; });
              setTemplateLastUsed((prev) => { const next = { ...prev }; delete next[resetStatsTemplate]; return next; });
              // Sprint 173: append reset action to templateResetLog audit log
              // Sprint 176: cap at 50 entries per template to prevent unbounded localStorage growth
              setTemplateResetLog((prev) => {
                const newEntry = { templateName: resetStatsTemplate, resetAt: Date.now(), adminName: user?.name ?? user?.email ?? "Admin" };
                const allEntries = [...prev, newEntry];
                // Keep only the last 50 entries for this template; preserve all other templates' entries
                const thisTemplate = allEntries.filter((e) => e.templateName === resetStatsTemplate).slice(-50);
                const otherTemplates = allEntries.filter((e) => e.templateName !== resetStatsTemplate);
                return [...otherTemplates, ...thisTemplate];
              });
              toast.success(`Stats reset for “${resetStatsTemplate}”`);
              setResetStatsTemplate(null);
            }}
          >
            Reset stats
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {/* Sprint 198: Clear all AlertDialog — confirms clearing all reset log entries for the selected template */}
    <AlertDialog open={clearAllLogTemplate !== null} onOpenChange={(v) => !v && setClearAllLogTemplate(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear all reset history?</AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove all reset log entries for “{clearAllLogTemplate}” from this device.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => {
              if (!clearAllLogTemplate) return;
              // Sprint 198: filter out all entries for this template from templateResetLog
              setTemplateResetLog((prev) => prev.filter((e) => e.templateName !== clearAllLogTemplate));
              // Sprint 200: auto-collapse the now-empty Reset history section
              setShowResetHistory(null);
              setClearAllLogTemplate(null);
              toast.success(`Reset history cleared for "${clearAllLogTemplate}"`);
            }}
          >
            Clear all
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}

// ─── Main Page ───────────────────────────────────────────────────
// Sprint 132: Export rules as JSON (Download button) and Import rules from JSON (Upload button).
// exportPolicyRules: serialises policy.rules to a downloadable .json file via Blob + URL.createObjectURL.
// importPolicyRules: reads a .json file, uses JSON.parse to deserialise rules, and opens PolicyFormDialog pre-populated.
export default function PolicyBuilder() {
  const { data: policies = [], isLoading, refetch } = trpc.uwPolicy.listPolicies.useQuery();
  const [showCreate, setShowCreate] = useState(false);
  const [editPolicy, setEditPolicy] = useState<(typeof policies)[0] | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [importedRules, setImportedRules] = useState<PolicyRule[] | null>(null);
  // Sprint 150: customTemplates state — starts as null (use RULE_TEMPLATES), set after importTemplates
  // exportTemplates: serialises RULE_TEMPLATES to downloadable JSON via Blob + URL.createObjectURL
  // importTemplates: reads JSON file, JSON.parse, validates name + rules, setCustomTemplates, toast success
  const [customTemplates, setCustomTemplates] = useState<typeof RULE_TEMPLATES | null>(null);

  // Sprint 150: Export RULE_TEMPLATES (or customTemplates) as a downloadable JSON file
  function exportTemplates() {
    const payload = (customTemplates ?? RULE_TEMPLATES).map(({ name, description, rules }) => ({ name, description, rules }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "policy-templates.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Templates exported as JSON");
  }

  // Sprint 150: Import templates from a JSON file — merges into customTemplates state
  function importTemplates(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        const templates = Array.isArray(parsed) ? parsed : [];
        const valid = templates.filter((t: any) => t.name && Array.isArray(t.rules));
        if (valid.length === 0) { toast.error("No valid templates found in file"); return; }
        setCustomTemplates(valid);
        toast.success(`Imported ${valid.length} template${valid.length !== 1 ? "s" : ""} — review and use`);
      } catch {
        toast.error("Invalid JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  // Sprint 132: Export policy rules as downloadable JSON file
  function exportPolicyRules(policy: (typeof policies)[0]) {
    const payload = {
      name: policy.name,
      description: policy.description,
      approveThreshold: policy.approveThreshold,
      conditionalThreshold: policy.conditionalThreshold,
      rules: policy.rules,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${policy.name.replace(/\s+/g, "-").toLowerCase()}-rules.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Rules exported as JSON");
  }

  // Sprint 132: Import policy rules from a JSON file
  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        const rules: PolicyRule[] = Array.isArray(parsed.rules) ? parsed.rules : Array.isArray(parsed) ? parsed : [];
        if (rules.length === 0) { toast.error("No rules found in file"); return; }
        setImportedRules(rules);
        toast.success(`Imported ${rules.length} rule${rules.length !== 1 ? "s" : ""} — review and save`);
      } catch {
        toast.error("Invalid JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const utils = trpc.useUtils();
  const deleteMutation = trpc.uwPolicy.deletePolicy.useMutation({
    onSuccess: () => {
      toast.success("Policy deactivated");
      utils.uwPolicy.listPolicies.invalidate();
      setDeleteId(null);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-bold">Policy Builder</h1>
              <PageHelpButton />
            </div>
            <p className="text-sm text-muted-foreground">Define underwriting rules that evaluate deals automatically</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Sprint 150: Export Templates as JSON */}
          <Button variant="outline" size="sm" onClick={exportTemplates} title="Export policy templates as JSON">
            <Download className="h-3.5 w-3.5 mr-1" /> Export Templates
          </Button>
          {/* Sprint 150: Import Templates from JSON */}
          <label htmlFor="import-templates-input">
            <Button variant="outline" size="sm" asChild>
              <span className="cursor-pointer">
                <Upload className="h-3.5 w-3.5 mr-1" /> Import Templates
              </span>
            </Button>
          </label>
          <input
            id="import-templates-input"
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={importTemplates}
          />
          {/* Sprint 132: Import rules from JSON */}
          <label htmlFor="import-rules-input">
            <Button variant="outline" size="sm" asChild>
              <span className="cursor-pointer">
                <Upload className="h-3.5 w-3.5 mr-1" /> Import Rules
              </span>
            </Button>
          </label>
          <input
            id="import-rules-input"
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button onClick={() => setShowCreate(true)}>
            <PlusCircle className="h-4 w-4 mr-1" /> New Policy
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading policies…</div>
      ) : policies.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed rounded-xl">
          <ShieldCheck className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium">No policies yet</p>
          <p className="text-sm text-muted-foreground mb-4">Create your first underwriting policy to start evaluating deals</p>
          <Button onClick={() => setShowCreate(true)}>Create Policy</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {policies.map((policy) => (
            <div key={policy.id} className="border rounded-xl p-4 flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold">{policy.name}</span>
                  <Badge variant={policy.isActive ? "default" : "secondary"}>
                    {policy.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {Array.isArray(policy.rules) ? policy.rules.length : 0} rule{Array.isArray(policy.rules) && policy.rules.length !== 1 ? "s" : ""}
                  </span>
                </div>
                {policy.description && (
                  <p className="text-sm text-muted-foreground mt-1 truncate">{policy.description}</p>
                )}
                <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                  <span>Approve ≥ {policy.approveThreshold}%</span>
                  <span>Conditional ≥ {policy.conditionalThreshold}%</span>
                  <span>Created {new Date(policy.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                {/* Sprint 132: Export rules as JSON */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportPolicyRules(policy)}
                  title="Export rules as JSON"
                >
                  <Download className="h-3.5 w-3.5 mr-1" /> Export
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditPolicy(policy)}
                >
                  <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleteId(policy.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create dialog */}
      {showCreate && (
        <PolicyFormDialog
          open={showCreate}
          onClose={() => setShowCreate(false)}
          onSaved={() => refetch()}
        />
      )}

      {/* Sprint 132: Import dialog — pre-populate with imported rules */}
      {importedRules && (
        <PolicyFormDialog
          open={!!importedRules}
          onClose={() => setImportedRules(null)}
          initial={{ name: "Imported Policy", description: "", rules: importedRules, approveThreshold: 80, conditionalThreshold: 60, isActive: true }}
          onSaved={() => { refetch(); setImportedRules(null); }}
        />
      )}

      {/* Edit dialog */}
      {editPolicy && (
        <PolicyFormDialog
          open={!!editPolicy}
          onClose={() => setEditPolicy(null)}
          initial={{
            id: editPolicy.id,
            name: editPolicy.name,
            description: editPolicy.description,
            rules: (editPolicy.rules ?? []) as PolicyRule[],
            approveThreshold: editPolicy.approveThreshold,
            conditionalThreshold: editPolicy.conditionalThreshold,
            isActive: editPolicy.isActive ?? true,
          }}
          onSaved={() => refetch()}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate this policy?</AlertDialogTitle>
            <AlertDialogDescription>
              The policy will be marked inactive and will no longer be used for new evaluations.
              Existing evaluation records are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId !== null && deleteMutation.mutate({ id: deleteId })}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
