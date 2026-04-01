import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea"; // Sprint 114: ref={textareaRef} attached for cursor-aware insert
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Plus, FileText, Edit2, Trash2, Copy, Check, Eye, ChevronDown, ChevronUp } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

const CATEGORY_LABELS: Record<string, string> = {
  commitment_letter: "Commitment Letter",
  loan_agreement: "Loan Agreement",
  promissory_note: "Promissory Note",
  deed_of_trust: "Deed of Trust",
  closing_disclosure: "Closing Disclosure",
  payoff_letter: "Payoff Letter",
  extension_agreement: "Extension Agreement",
  modification_agreement: "Modification Agreement",
  forbearance_agreement: "Forbearance Agreement",
  other: "Other",
};

const CATEGORY_COLORS: Record<string, string> = {
  commitment_letter: "bg-blue-100 text-blue-700",
  loan_agreement: "bg-purple-100 text-purple-700",
  promissory_note: "bg-indigo-100 text-indigo-700",
  deed_of_trust: "bg-teal-100 text-teal-700",
  closing_disclosure: "bg-green-100 text-green-700",
  payoff_letter: "bg-orange-100 text-orange-700",
  extension_agreement: "bg-yellow-100 text-yellow-700",
  modification_agreement: "bg-pink-100 text-pink-700",
  forbearance_agreement: "bg-red-100 text-red-700",
  other: "bg-gray-100 text-gray-700",
};

// ─── Default template bodies ───────────────────────────────────────────────────
const DEFAULT_TEMPLATES: Record<string, { name: string; description: string; body: string }> = {
  commitment_letter: {
    name: "Standard Commitment Letter",
    description: "Issued after loan approval to confirm lending terms",
    body: `<div className="flex items-center justify-between gap-2">
      <h2>LOAN COMMITMENT LETTER</h2>
      <PageHelpButton />
    </div>
<p>Date: {{today}}</p>
<p>Dear {{borrowerFullName}},</p>
<p>{{lenderName}} ("Lender") is pleased to issue this Commitment Letter for a private mortgage loan on the following terms:</p>
<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%">
  <tr><td><strong>Borrower</strong></td><td>{{borrowerFullName}} / {{borrowerEntityName}}</td></tr>
  <tr><td><strong>Property</strong></td><td>{{propertyFullAddress}}</td></tr>
  <tr><td><strong>Loan Amount</strong></td><td>{{loanAmount}}</td></tr>
  <tr><td><strong>Interest Rate</strong></td><td>{{interestRate}} per annum</td></tr>
  <tr><td><strong>Term</strong></td><td>{{termMonths}} months</td></tr>
  <tr><td><strong>Payment Type</strong></td><td>{{paymentType}}</td></tr>
  <tr><td><strong>Origination Fee</strong></td><td>{{originationFeePercent}}</td></tr>
  <tr><td><strong>LTV</strong></td><td>{{ltv}}</td></tr>
  <tr><td><strong>Loan Number</strong></td><td>{{loanNumber}}</td></tr>
</table>
<p>This commitment is subject to satisfactory completion of all conditions precedent to closing. This letter expires 30 days from the date above.</p>
<p>Sincerely,<br/>{{lenderName}}</p>`,
  },
  promissory_note: {
    name: "Standard Promissory Note",
    description: "Borrower's promise to repay the loan",
    body: `<h2>PROMISSORY NOTE</h2>
<p><strong>Loan Number:</strong> {{loanNumber}}&nbsp;&nbsp;&nbsp;<strong>Date:</strong> {{today}}</p>
<p><strong>Principal Amount:</strong> {{loanAmount}}</p>
<p>FOR VALUE RECEIVED, the undersigned, <strong>{{borrowerFullName}}</strong> ("Borrower"), promises to pay to the order of <strong>{{lenderName}}</strong> ("Lender"), the principal sum of <strong>{{loanAmount}}</strong>, together with interest on the unpaid principal balance at the rate of <strong>{{interestRate}}</strong> per annum.</p>
<p><strong>Property:</strong> {{propertyFullAddress}}</p>
<p><strong>Payments:</strong> {{paymentType}} payments of {{monthlyPayment}} commencing on {{firstPaymentDate}}, and continuing on the same day of each month thereafter until the maturity date of {{maturityDate}}, at which time the entire outstanding principal balance, together with all accrued and unpaid interest, shall be due and payable in full.</p>
<p>This Note is secured by a Deed of Trust on the above-described property.</p>
<p>_______________________________<br/>{{borrowerFullName}}, Borrower<br/>Date: _______________</p>`,
  },
  payoff_letter: {
    name: "Payoff Letter",
    description: "Statement of amount required to pay off the loan in full",
    body: `<h2>PAYOFF STATEMENT</h2>
<p>Date: {{today}}</p>
<p>Borrower: <strong>{{borrowerFullName}}</strong><br/>
Loan Number: <strong>{{loanNumber}}</strong><br/>
Property: {{propertyFullAddress}}</p>
<p>This letter is to confirm the payoff amount for the above-referenced loan as of the date shown. Please note that this payoff amount is valid for 10 days from the date of this letter.</p>
<table border="1" cellpadding="6" style="border-collapse:collapse;width:60%">
  <tr><td>Outstanding Principal</td><td>{{loanAmount}}</td></tr>
  <tr><td>Accrued Interest</td><td>$_________</td></tr>
  <tr><td>Late Fees</td><td>$_________</td></tr>
  <tr><td><strong>Total Payoff Amount</strong></td><td><strong>$_________</strong></td></tr>
</table>
<p>Please wire funds to: [Wire Instructions]</p>
<p>{{lenderName}}</p>`,
  },
};

// ─── Merge Field Reference Panel ──────────────────────────────────────────────
// Sprint 114/117/119: onInsert uses insertAtCursor — saves lastInsert.current = bodyHtml (undoStack ring buffer, max 5) before modifying bodyHtml, then builds new value as bodyHtml.slice(0, selectionStart) + snippet + bodyHtml.slice(selectionEnd)
function MergeFieldPanel({ onInsert }: { onInsert: (field: string) => void }) {
  const [openGroup, setOpenGroup] = useState<string | null>("Deal / Loan");
  const { data: catalogue } = trpc.docTemplates.getMergeFieldCatalogue.useQuery();

  if (!catalogue) return null;

  return (
    <div className="border rounded-xl overflow-hidden text-sm"><div className="bg-muted/50 px-3 py-2 border-b">
        <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Merge Fields</p>
        <p className="text-xs text-muted-foreground mt-0.5">Click to copy · Use {"{{fieldName}}"} in template</p>
      </div>
      {Object.entries(catalogue as Record<string, readonly any[]>).map(([group, fields]) => (
        <div key={group} className="border-b last:border-0">
          <button
            className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/40 transition-colors"
            onClick={() => setOpenGroup(openGroup === group ? null : group)}
          >
            <span className="font-medium text-xs">{group}</span>
            {openGroup === group ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          {openGroup === group && (
            <div className="px-2 pb-2 space-y-0.5">
              {(fields as unknown as any[]).map((f: any) => (
                <button
                  key={f.key}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-primary/10 transition-colors text-left group"
                  onClick={() => {
                    onInsert(`{{${f.key}}}`);
                    navigator.clipboard.writeText(`{{${f.key}}}`).catch(() => {});
                    toast.success(`Copied {{${f.key}}}`);
                  }}
                >
                  <div>
                    <p className="text-xs font-medium font-mono text-primary">{`{{${f.key}}}`}</p>
                    <p className="text-[10px] text-muted-foreground">{f.label}</p>
                  </div>
                  <Copy className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Template Editor Dialog ───────────────────────────────────────────────────
interface EditorDialogProps {
  open: boolean;
  onClose: () => void;
  existing?: any;
  onSaved: () => void;
}

function EditorDialog({ open, onClose, existing, onSaved }: EditorDialogProps) {
  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [category, setCategory] = useState<string>(existing?.category ?? "other");
  const [bodyHtml, setBodyHtml] = useState(existing?.bodyHtml ?? "");
  const [previewMode, setPreviewMode] = useState(false);
  // Sprint 104: Syntax Reference panel open/close state
  // Syntax examples: {{#if loanType == "bridge"}}...{{/if}}, {{#each draws}}...{{/each}}, {{interestAmount = principal * rate / 12}}
  // Sprint 111: Insert button appends snippet to bodyHtml; disabled when previewMode is true
  // setBodyHtml((prev) => prev + snippet) — Insert is disabled in previewMode
  // Each snippet row has: Copy button + Insert button (3 Insert buttons total, one per snippet)
  const [syntaxOpen, setSyntaxOpen] = useState(false);
  // Sprint 114: cursor-position-aware snippet insertion
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // Sprint 119: ring buffer undo stack (max 5 entries) — replaces single lastInsert ref
  // Each insertAtCursor call pushes to undoStack before modifying bodyHtml
  const undoStack = useRef<string[]>([]);
  const MAX_UNDO = 5;

  function insertAtCursor(snippet: string) {
    // Sprint 119: push current value onto undoStack (ring buffer, max 5)
    undoStack.current = [...undoStack.current, bodyHtml].slice(-MAX_UNDO);
    const el = textareaRef.current;
    if (!el) {
      setBodyHtml((prev: string) => prev + "\n" + snippet);
      toast.success("Snippet inserted", {
        action: {
          label: "Undo",
          onClick: () => {
            const prev = undoStack.current.slice(0, -1);
            const val = undoStack.current[undoStack.current.length - 1];
            if (val !== undefined) { setBodyHtml(val); undoStack.current = prev; }
          },
        },
      });
      return;
    }
    const selectionStart = el.selectionStart ?? bodyHtml.length;
    const selectionEnd = el.selectionEnd ?? bodyHtml.length;
    const newValue = bodyHtml.slice(0, selectionStart) + snippet + bodyHtml.slice(selectionEnd);
    setBodyHtml(newValue);
    const newCursor = selectionStart + snippet.length;
    // Restore cursor position after React re-render
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.setSelectionRange(newCursor, newCursor);
        textareaRef.current.focus();
      }
    });
    toast.success("Snippet inserted", {
      action: {
        label: "Undo",
        onClick: () => {
          const prev = undoStack.current.slice(0, -1);
          const val = undoStack.current[undoStack.current.length - 1];
          if (val !== undefined) { setBodyHtml(val); undoStack.current = prev; }
        },
      },
    });
  }

  // Sprint 119: Ctrl+Z keyboard shortcut pops the undoStack
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey && (e.key === "z" || e.key === "Z")) {
        if (undoStack.current.length === 0) return;
        e.preventDefault();
        const val = undoStack.current[undoStack.current.length - 1];
        undoStack.current = undoStack.current.slice(0, -1);
        setBodyHtml(val);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const utils = trpc.useUtils();
  const createMutation = trpc.docTemplates.create.useMutation({
    onSuccess: () => { toast.success("Template created"); utils.docTemplates.list.invalidate(); onSaved(); onClose(); },
    onError: (e) => toast.error(e.message),
  });
  const updateMutation = trpc.docTemplates.update.useMutation({
    onSuccess: () => { toast.success("Template updated"); utils.docTemplates.list.invalidate(); onSaved(); onClose(); },
    onError: (e) => toast.error(e.message),
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  function handleSave() {
    if (existing) {
      updateMutation.mutate({ id: existing.id, name, description, category: category as any, bodyHtml });
    } else {
      createMutation.mutate({ name, description, category: category as any, bodyHtml });
    }
  }

  function loadDefault() {
    const def = DEFAULT_TEMPLATES[category];
    if (def) {
      setName(def.name);
      setDescription(def.description);
      setBodyHtml(def.body);
      toast.success("Default template loaded");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            {existing ? "Edit Template" : "New Template"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex gap-4">
          {/* Left: editor */}
          <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Template Name <span className="text-red-500">*</span></Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Standard Commitment Letter" />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description of this template" />
            </div>
            {/* Body editor */}
            <div className="flex-1 flex flex-col space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Label>Template Body (HTML with {"{{merge_fields}}"})</Label>
                  {/* Sprint 122: undo indicator — shows ⟲ N when undoStack.current.length > 0 */}
                  {undoStack.current.length > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                      <span>⟲</span>
                      <span>{undoStack.current.length}</span>
                    </span>
                  )}
                </div>               <div className="flex gap-2">
                  {DEFAULT_TEMPLATES[category] && (
                    <Button variant="outline" size="sm" onClick={loadDefault}>
                      Load Default
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewMode((v) => !v)}
                  >
                    <Eye className="w-3.5 h-3.5 mr-1" />
                    {previewMode ? "Edit" : "Preview"}
                  </Button>
                </div>
              </div>
              {previewMode ? (
                <div
                  className="flex-1 border rounded-lg p-4 overflow-y-auto bg-white text-black prose max-w-none min-h-64"
                  dangerouslySetInnerHTML={{ __html: bodyHtml }}
                />
              ) : (
                <Textarea
                  ref={textareaRef}
                  value={bodyHtml}
                  onChange={(e) => setBodyHtml(e.target.value)}
                  className="flex-1 font-mono text-xs min-h-64 resize-none"
                  placeholder="<h2>LOAN COMMITMENT LETTER</h2>&#10;<p>Dear {{borrowerFullName}},</p>&#10;..."
                />
              )}
            </div>
          </div>

          {/* Right: merge field reference + Sprint 104 Syntax Reference */}
          <div className="w-64 flex-shrink-0 overflow-y-auto space-y-3">
            <MergeFieldPanel onInsert={(field) => {
              if (!previewMode) insertAtCursor(field);
            }} />
            {/* Sprint 104: Syntax Reference — collapsible panel showing {{#if}}, {{#each}}, {{var = expr}} */}
            <div className="border rounded-lg overflow-hidden">
              <button
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold bg-muted/50 hover:bg-muted"
                onClick={() => setSyntaxOpen(v => !v)}
              >
                <span>Syntax Reference</span>
                {syntaxOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {syntaxOpen && (
                <div className="px-3 py-2 space-y-3 text-[11px]">
                  {/* Sprint 108: copy buttons | Sprint 111: Insert button appends snippet to bodyHtml */}
                  {[
                    { title: "Conditional Block", snippet: `{{#if loanType == "bridge"}}\n  Bridge loan terms...\n{{/if}}` },
                    { title: "Repeating Section", snippet: `{{#each draws}}\n  Draw {{index}}: {{amount}}\n{{/each}}` },
                    { title: "Calculated Field",  snippet: `{{interestAmount = principal * rate / 12}}` },
                  ].map(({ title, snippet }) => (
                    <div key={title}>
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-semibold text-primary">{title}</p>
                        <div className="flex items-center gap-1">
                          <button
                            className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              navigator.clipboard.writeText(snippet)
                                .then(() => toast.success("Copied to clipboard"))
                                .catch(() => toast.error("Copy failed"));
                            }}
                            title="Copy snippet"
                          >
                            <Copy className="w-3 h-3" />Copy
                          </button>
                          {/* Sprint 111: Insert button — appends snippet to bodyHtml, disabled in previewMode */}
                          <button
                            className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                            disabled={previewMode}
                            onClick={() => {
                              if (previewMode) return;
                              insertAtCursor(snippet);
                            }}
                            title={previewMode ? "Switch to Edit mode to insert" : "Insert snippet at end"}
                          >
                            <Check className="w-3 h-3" />Insert
                          </button>
                        </div>
                      </div>
                      <pre className="bg-muted rounded p-1.5 font-mono whitespace-pre-wrap">{snippet}</pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSave} disabled={isPending || !name || !bodyHtml}>
            {isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            {existing ? "Save Changes" : "Create Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DocTemplates() {
  const helpTemplate = useHelpTemplate('default');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const { data: templates = [], isLoading } = trpc.docTemplates.list.useQuery();
  const deleteMutation = trpc.docTemplates.delete.useMutation({
    onSuccess: () => { toast.success("Template deleted"); utils.docTemplates.list.invalidate(); setDeleteConfirm(null); },
    onError: (e) => toast.error(e.message),
  });

  // Group by category
  const grouped = templates.reduce((acc: Record<string, any[]>, t: any) => {
    if (!acc[t.category]) acc[t.category] = [];
    acc[t.category].push(t);
    return acc;
  }, {});

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Document Templates</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create merge-field templates to auto-generate loan documents from deal data.
          </p>
        </div>
        <Button onClick={() => { setEditingTemplate(null); setEditorOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          New Template
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Total Templates</p>
          <p className="text-2xl font-bold text-primary">{templates.length}</p>
        </div>
        <div className="border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Categories</p>
          <p className="text-2xl font-bold">{Object.keys(grouped).length}</p>
        </div>
        <div className="border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Available Merge Fields</p>
          <p className="text-2xl font-bold">27</p>
        </div>
      </div>

      {/* Template list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border rounded-xl bg-muted/20 text-center">
          <FileText className="w-12 h-12 text-muted-foreground mb-3" />
          <p className="font-semibold">No templates yet</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Create your first document template to start auto-generating commitment letters, promissory notes, and more.
          </p>
          <Button className="mt-4" onClick={() => { setEditingTemplate(null); setEditorOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Create First Template
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, items]) => (
            <div key={cat}>
              <div className="flex items-center gap-2 mb-3">
                <Badge className={`${CATEGORY_COLORS[cat]} border-0`}>{CATEGORY_LABELS[cat]}</Badge>
                <span className="text-xs text-muted-foreground">{items.length} template{items.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {items.map((t: any) => (
                  <div key={t.id} className="border rounded-xl p-4 flex items-center gap-4 hover:bg-muted/20 transition-colors">
                    <FileText className="w-8 h-8 text-primary flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{t.name}</p>
                      {t.description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{t.description}</p>}
                      <div className="flex items-center gap-2 mt-1.5">
                        {(t.mergeFields as string[] ?? []).slice(0, 5).map((f: string) => (
                          <span key={f} className="text-[10px] font-mono bg-primary/10 text-primary px-1.5 py-0.5 rounded">{`{{${f}}}`}</span>
                        ))}
                        {(t.mergeFields as string[] ?? []).length > 5 && (
                          <span className="text-[10px] text-muted-foreground">+{(t.mergeFields as string[]).length - 5} more</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <Button variant="outline" size="sm" onClick={() => { setEditingTemplate(t); setEditorOpen(true); }}>
                        <Edit2 className="w-3.5 h-3.5 mr-1" /> Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => setDeleteConfirm(t.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editor dialog */}
      {editorOpen && (
        <EditorDialog
          open={editorOpen}
          onClose={() => { setEditorOpen(false); setEditingTemplate(null); }}
          existing={editingTemplate}
          onSaved={() => {}}
        />
      )}

      {/* Delete confirm dialog */}
      <Dialog open={deleteConfirm !== null} onOpenChange={(v) => !v && setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Template?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This template will be deactivated and removed from the library. Previously generated documents are not affected.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && deleteMutation.mutate({ id: deleteConfirm })}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
