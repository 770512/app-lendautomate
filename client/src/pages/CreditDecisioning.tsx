import { useState } from "react";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Plus, Trash2, Edit2, CheckCircle2, XCircle, AlertTriangle,
  Zap, Star, ToggleLeft, ToggleRight, ChevronDown, ChevronUp, Bot,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { AIChatBox, type Message } from "@/components/AIChatBox";
import { PageSkeleton } from '@/components/PageSkeleton';

// ─── Types ────────────────────────────────────────────────────────────────────
type Rule = {
  id: string;
  field: string;
  operator: string;
  value: string | number | string[];
  weight: number;
  hardStop: boolean;
  label: string;
};

type Thresholds = { approve: number; conditional: number };

type Scorecard = {
  id: number;
  name: string;
  description: string | null;
  productType: string | null;
  isActive: boolean;
  isDefault: boolean;
  rules: string;
  thresholds: string;
  createdAt: Date;
};

// ─── Constants ────────────────────────────────────────────────────────────────
const FIELDS = [
  { value: "ltv", label: "LTV (%)" },
  { value: "creditScore", label: "Credit Score" },
  { value: "dscr", label: "DSCR" },
  { value: "loanAmount", label: "Loan Amount ($)" },
  { value: "loanTerm", label: "Loan Term (months)" },
  { value: "propertyType", label: "Property Type" },
  { value: "loanType", label: "Loan Type" },
  { value: "borrowerExperience", label: "Borrower Experience (years)" },
  { value: "occupancyType", label: "Occupancy Type" },
  { value: "loanPurpose", label: "Loan Purpose" },
];

const OPERATORS = [
  { value: "lte", label: "≤ (less than or equal)" },
  { value: "gte", label: "≥ (greater than or equal)" },
  { value: "lt", label: "< (less than)" },
  { value: "gt", label: "> (greater than)" },
  { value: "eq", label: "= (equals)" },
  { value: "neq", label: "≠ (not equals)" },
  { value: "in", label: "in (comma-separated list)" },
  { value: "not_in", label: "not in (comma-separated list)" },
];

const PRODUCT_TYPES = ["Bridge", "Construction", "Rehab", "Commercial", "DSCR", "Hard Money", "All"];

// ─── Rule Row Component ───────────────────────────────────────────────────────
function RuleRow({
  rule, index, onChange, onDelete,
}: {
  rule: Rule;
  index: number;
  onChange: (r: Rule) => void;
  onDelete: () => void;
}) {
  return (
    <div className="grid grid-cols-12 gap-2 items-center p-2 bg-muted/30 rounded-lg border border-border/50"><div className="col-span-3">
        <Select value={rule.field} onValueChange={(v) => onChange({ ...rule, field: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELDS.map((f) => (
              <SelectItem key={f.value} value={f.value} className="text-xs">{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-2">
        <Select value={rule.operator} onValueChange={(v) => onChange({ ...rule, operator: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPERATORS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-2">
        <Input
          className="h-8 text-xs"
          value={Array.isArray(rule.value) ? rule.value.join(",") : String(rule.value)}
          onChange={(e) => {
            const v = e.target.value;
            onChange({ ...rule, value: v.includes(",") ? v.split(",").map((s) => s.trim()) : v });
          }}
          placeholder="Value"
        />
      </div>
      <div className="col-span-2">
        <Input
          className="h-8 text-xs"
          value={rule.label}
          onChange={(e) => onChange({ ...rule, label: e.target.value })}
          placeholder="Label"
        />
      </div>
      <div className="col-span-1 flex justify-center">
        <Input
          type="number"
          className="h-8 text-xs w-14"
          value={rule.weight}
          min={0}
          max={100}
          onChange={(e) => onChange({ ...rule, weight: parseInt(e.target.value) || 0 })}
        />
      </div>
      <div className="col-span-1 flex justify-center">
        <Switch
          checked={rule.hardStop}
          onCheckedChange={(v) => onChange({ ...rule, hardStop: v })}
        />
      </div>
      <div className="col-span-1 flex justify-center">
        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ─── Scorecard Editor Dialog ──────────────────────────────────────────────────
function ScorecardEditorDialog({
  open, onClose, scorecard, onSaved,
}: {
  open: boolean;
  onClose: () => void;
  scorecard: Scorecard | null;
  onSaved: () => void;
}) {
  const isEdit = !!scorecard;
  const [name, setName] = useState(scorecard?.name ?? "");
  const [description, setDescription] = useState(scorecard?.description ?? "");
  const [productType, setProductType] = useState(scorecard?.productType ?? "All");
  const [isDefault, setIsDefault] = useState(scorecard?.isDefault ?? false);
  const [rules, setRules] = useState<Rule[]>(() => {
    try { return JSON.parse(scorecard?.rules ?? "[]"); } catch { return []; }
  });
  const [thresholds, setThresholds] = useState<Thresholds>(() => {
    try { return JSON.parse(scorecard?.thresholds ?? '{"approve":80,"conditional":60}'); } catch { return { approve: 80, conditional: 60 }; }
  });
  const [alertThresholdPercent, setAlertThresholdPercent] = useState<number | null>(
    scorecard?.alertThresholdPercent !== undefined && scorecard?.alertThresholdPercent !== null
      ? parseFloat(String(scorecard.alertThresholdPercent))
      : null
  );

  const createMut = trpc.creditDecisioning.createScorecard.useMutation();
  const updateMut = trpc.creditDecisioning.updateScorecard.useMutation();

  const totalWeight = rules.reduce((s, r) => s + r.weight, 0);

  const addRule = () => {
    setRules((prev) => [...prev, {
      id: `r${Date.now()}`,
      field: "ltv",
      operator: "lte",
      value: 75,
      weight: 10,
      hardStop: false,
      label: "New Rule",
    }]);
  };

  const handleSave = async () => {
    if (!name.trim()) { toast.error("Scorecard name is required"); return; }
    try {
      if (isEdit && scorecard) {
        await updateMut.mutateAsync({ id: scorecard.id, name, description, productType, isDefault, rules: rules as Parameters<typeof updateMut.mutateAsync>[0]['rules'], thresholds, alertThresholdPercent });
      } else {
        await createMut.mutateAsync({ name, description, productType, isDefault, rules: rules as Parameters<typeof createMut.mutateAsync>[0]['rules'], thresholds, alertThresholdPercent });
      }
      toast.success(`Scorecard ${isEdit ? "updated" : "created"} successfully`);
      onSaved();
      onClose();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save scorecard");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Scorecard" : "New Scorecard"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Standard Bridge Scorecard" />
            </div>
            <div className="space-y-1.5">
              <Label>Product Type</Label>
              <Select value={productType} onValueChange={setProductType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRODUCT_TYPES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Describe when this scorecard applies..." />
          </div>

          {/* Thresholds */}
          <div className="p-3 bg-muted/40 rounded-lg space-y-2">
            <p className="text-sm font-medium">Decision Thresholds (% of max score)</p>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1">
                <Label className="text-xs text-emerald-600">Approve ≥</Label>
                <div className="flex items-center gap-1">
                  <Input type="number" className="h-8" value={thresholds.approve} min={0} max={100}
                    onChange={(e) => setThresholds((t) => ({ ...t, approve: parseInt(e.target.value) || 0 }))} />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-amber-600">Conditional ≥</Label>
                <div className="flex items-center gap-1">
                  <Input type="number" className="h-8" value={thresholds.conditional} min={0} max={100}
                    onChange={(e) => setThresholds((t) => ({ ...t, conditional: parseInt(e.target.value) || 0 }))} />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-destructive">Decline &lt;</Label>
                <div className="flex items-center gap-1">
                  <Input type="number" className="h-8" value={thresholds.conditional} disabled />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
            </div>
            {/* Alert threshold */}
            <div className="pt-2 border-t border-border/50">
              <p className="text-xs text-muted-foreground mb-2">Alert loan officer by email when score drops below this threshold. Leave blank to disable.</p>
              <div className="flex items-center gap-2 max-w-[200px]">
                <Label className="text-xs text-orange-600 whitespace-nowrap">Alert below</Label>
                <Input
                  type="number"
                  className="h-8"
                  placeholder="e.g. 40"
                  value={alertThresholdPercent ?? ""}
                  min={0}
                  max={100}
                  onChange={(e) => {
                    const v = e.target.value;
                    setAlertThresholdPercent(v === "" ? null : parseInt(v) || 0);
                  }}
                />
                <span className="text-xs text-muted-foreground">%</span>
              </div>
            </div>
          </div>

          {/* Rules */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Scoring Rules</p>
                <p className="text-xs text-muted-foreground">Total weight: {totalWeight} pts. Hard stops trigger an immediate Decline regardless of score.</p>
              </div>
              <Button size="sm" variant="outline" onClick={addRule}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Rule
              </Button>
            </div>

            {/* Header */}
            <div className="grid grid-cols-12 gap-2 px-2 text-xs text-muted-foreground font-medium">
              <div className="col-span-3">Field</div>
              <div className="col-span-2">Operator</div>
              <div className="col-span-2">Value</div>
              <div className="col-span-2">Label</div>
              <div className="col-span-1 text-center">Wt</div>
              <div className="col-span-1 text-center">Stop</div>
              <div className="col-span-1"></div>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {rules.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-6">No rules yet. Click "Add Rule" to get started.</p>
              )}
              {rules.map((rule, i) => (
                <RuleRow
                  key={rule.id}
                  rule={rule}
                  index={i}
                  onChange={(r) => setRules((prev) => prev.map((x, j) => j === i ? r : x))}
                  onDelete={() => setRules((prev) => prev.filter((_, j) => j !== i))}
                />
              ))}
            </div>
          </div>

          {/* Set as Default */}
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
            <Switch checked={isDefault} onCheckedChange={setIsDefault} />
            <div>
              <p className="text-sm font-medium">Set as Default Scorecard</p>
              <p className="text-xs text-muted-foreground">This scorecard will be pre-selected when running decisions on deals</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}>
            {createMut.isPending || updateMut.isPending ? "Saving..." : "Save Scorecard"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CreditDecisioning() {
  const [isLoading] = useState(false);
  const helpTemplate = useHelpTemplate('default');
  const { hasModule: hasCreditDecisioning, isLoading: creditLoading } = useModuleAccess("creditDecisioning");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Scorecard | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const { data: scorecards = [], refetch } = trpc.creditDecisioning.listScorecards.useQuery();
  const seedMut = trpc.creditDecisioning.seedDefault.useMutation();
  const deleteMut = trpc.creditDecisioning.deleteScorecard.useMutation();
  const updateMut = trpc.creditDecisioning.updateScorecard.useMutation();
  const chatMut = trpc.creditDecisioning.chat.useMutation();;

  const handleSeedDefault = async () => {
    const res = await seedMut.mutateAsync();
    if (res.seeded) { toast.success("Default scorecard created"); refetch(); }
    else toast.info("A scorecard already exists — no default was seeded");
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this scorecard? This cannot be undone.")) return;
    await deleteMut.mutateAsync({ id });
    toast.success("Scorecard deleted");
    refetch();
  };

  const handleToggleActive = async (sc: Scorecard) => {
    await updateMut.mutateAsync({ id: sc.id, isActive: !sc.isActive });
    toast.success(`Scorecard ${sc.isActive ? "deactivated" : "activated"}`);
    refetch();
  };

  const getRecommendationColor = (rec: string) => {
    if (rec === "approve") return "text-emerald-600 bg-emerald-50 border-emerald-200";
    if (rec === "conditional") return "text-amber-600 bg-amber-50 border-amber-200";
    return "text-destructive bg-destructive/10 border-destructive/20";
  };

  if (creditLoading) return null;
  if (!hasCreditDecisioning) return <UpgradePrompt module="creditDecisioning" />;

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Credit Decisioning Engine</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Build configurable scorecards with weighted rules to auto-score deals and generate Approve / Conditional / Decline recommendations.
          </p>
        </div>
        <div className="flex gap-2">
          {scorecards.length === 0 && (
            <Button variant="outline" onClick={handleSeedDefault} disabled={seedMut.isPending}>
              <Zap className="h-4 w-4 mr-2" />
              Seed Default
            </Button>
          )}
          <Button onClick={() => { setEditingCard(null); setEditorOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" /> New Scorecard
          </Button>
          <PageHelpButton />
        </div>
      </div>

      {/* How it works */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: <Edit2 className="h-5 w-5 text-primary" />, title: "1. Build Rules", desc: "Define weighted rules for LTV, credit score, DSCR, loan amount, and more. Mark critical rules as Hard Stops." },
          { icon: <Zap className="h-5 w-5 text-amber-500" />, title: "2. Set Thresholds", desc: "Configure score % thresholds for Approve, Conditional, and Decline outcomes." },
          { icon: <CheckCircle2 className="h-5 w-5 text-emerald-500" />, title: "3. Run on Deals", desc: "Open any Deal → Underwriting tab → Run Decision to get an instant scored recommendation." },
        ].map((step) => (
          <div key={step.title} className="flex gap-3 p-4 bg-muted/30 rounded-lg border border-border/50">
            <div className="mt-0.5 shrink-0">{step.icon}</div>
            <div>
              <p className="text-sm font-semibold">{step.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Scorecards */}
      {scorecards.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Zap className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="font-semibold text-lg">No Scorecards Yet</h3>
            <p className="text-muted-foreground text-sm mt-1 max-w-sm">
              Create your first scorecard or seed the default one to start auto-scoring deals.
            </p>
            <div className="flex gap-3 mt-4">
              <Button variant="outline" onClick={handleSeedDefault}>Seed Default Scorecard</Button>
              <Button onClick={() => { setEditingCard(null); setEditorOpen(true); }}>Create Custom</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {(scorecards as Scorecard[]).map((sc) => {
            const rules: Rule[] = (() => { try { return JSON.parse(sc.rules); } catch { return []; } })();
            const thresholds: Thresholds = (() => { try { return JSON.parse(sc.thresholds); } catch { return { approve: 80, conditional: 60 }; } })();
            const totalWeight = rules.reduce((s, r) => s + r.weight, 0);
            const hardStops = rules.filter((r) => r.hardStop).length;
            const isExpanded = expandedId === sc.id;

            return (
              <Card key={sc.id} className={`transition-all ${!sc.isActive ? "opacity-60" : ""}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base">{sc.name}</CardTitle>
                          {sc.isDefault && (
                            <Badge variant="outline" className="text-xs border-amber-300 text-amber-600 bg-amber-50">
                              <Star className="h-3 w-3 mr-1" /> Default
                            </Badge>
                          )}
                          <Badge variant={sc.isActive ? "default" : "secondary"} className="text-xs">
                            {sc.isActive ? "Active" : "Inactive"}
                          </Badge>
                          {sc.productType && (
                            <Badge variant="outline" className="text-xs">{sc.productType}</Badge>
                          )}
                        </div>
                        {sc.description && (
                          <CardDescription className="text-xs mt-0.5">{sc.description}</CardDescription>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleToggleActive(sc)}>
                        {sc.isActive ? <ToggleRight className="h-4 w-4 text-emerald-500" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingCard(sc); setEditorOpen(true); }}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(sc.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setExpandedId(isExpanded ? null : sc.id)}>
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="flex gap-6 mt-2 text-xs text-muted-foreground">
                    <span><strong className="text-foreground">{rules.length}</strong> rules</span>
                    <span><strong className="text-foreground">{totalWeight}</strong> total points</span>
                    <span><strong className="text-destructive">{hardStops}</strong> hard stops</span>
                    <span>Approve ≥ <strong className="text-emerald-600">{thresholds.approve}%</strong></span>
                    <span>Conditional ≥ <strong className="text-amber-600">{thresholds.conditional}%</strong></span>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent className="pt-0">
                    <div className="space-y-1.5">
                      {/* Rule list header */}
                      <div className="grid grid-cols-12 gap-2 px-2 text-xs text-muted-foreground font-medium border-b pb-1">
                        <div className="col-span-3">Field</div>
                        <div className="col-span-2">Operator</div>
                        <div className="col-span-2">Value</div>
                        <div className="col-span-3">Label</div>
                        <div className="col-span-1 text-center">Weight</div>
                        <div className="col-span-1 text-center">Hard Stop</div>
                      </div>
                      {rules.map((rule) => (
                        <div key={rule.id} className="grid grid-cols-12 gap-2 px-2 py-1.5 text-xs rounded hover:bg-muted/30">
                          <div className="col-span-3 font-medium">{FIELDS.find((f) => f.value === rule.field)?.label ?? rule.field}</div>
                          <div className="col-span-2 text-muted-foreground">{OPERATORS.find((o) => o.value === rule.operator)?.label.split(" ")[0] ?? rule.operator}</div>
                          <div className="col-span-2">{Array.isArray(rule.value) ? rule.value.join(", ") : String(rule.value)}</div>
                          <div className="col-span-3 text-muted-foreground">{rule.label}</div>
                          <div className="col-span-1 text-center font-semibold">{rule.weight}</div>
                          <div className="col-span-1 flex justify-center">
                            {rule.hardStop
                              ? <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                              : <span className="text-muted-foreground">—</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* AI Credit Analyst Assistant */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="h-4 w-4 text-primary" />
            AI Credit Analyst
          </CardTitle>
          <CardDescription>
            Ask questions about scorecard rules, LTV/DSCR thresholds, or underwriting best practices.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <AIChatBox
            messages={chatMessages}
            isLoading={chatMut.isPending}
            placeholder="Ask about LTV limits, DSCR requirements, hard stop rules…"
            height={420}
            onSendMessage={async (content) => {
              const userMsg: Message = { role: "user", content };
              const nextMessages = [...chatMessages, userMsg];
              setChatMessages(nextMessages);
              try {
                const res = await chatMut.mutateAsync({ messages: nextMessages });
                setChatMessages([
                  ...nextMessages,
                  { role: "assistant", content: res.content },
                ]);
              } catch (e: unknown) {
                toast.error(e instanceof Error ? e.message : "AI assistant error");
              }
            }}
          />
        </CardContent>
      </Card>

      {/* Editor Dialog */}
      <ScorecardEditorDialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        scorecard={editingCard}
        onSaved={refetch}
      />
    </div>
  );
}
