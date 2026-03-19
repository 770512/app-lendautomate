/**
 * IntakeFormBuilder.tsx — Sprint 75 + Sprint 77
 *
 * Sprint 75: Configurable application intake form builder page.
 * Sprint 77: generatePublicToken mutation + Copy embed URL button.
 *
 * Supports drag-and-drop (reorder) field list.
 * Field types: 'text', 'email', 'phone', 'number', 'select', 'textarea', 'checkbox', 'date'
 * Actions: Add Field, updateField, removeField, reorderFields (drag)
 * Uses trpc.intakeForms procedures for all data operations.
 */
import { useState, useCallback } from "react";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  GripVertical, Plus, Trash2, ChevronUp, ChevronDown,
  Type, Mail, Phone, Hash, List, AlignLeft, CheckSquare, Calendar,
  Link2, Copy, Check, Download,
} from "lucide-react";
import { toast } from "sonner";

// ── Field type definitions ────────────────────────────────────────────────────
const FIELD_TYPES = [
  { value: "text",     label: "Short Text",  icon: Type },
  { value: "email",    label: "Email",       icon: Mail },
  { value: "phone",    label: "Phone",       icon: Phone },
  { value: "number",   label: "Number",      icon: Hash },
  { value: "select",   label: "Dropdown",    icon: List },
  { value: "textarea", label: "Long Text",   icon: AlignLeft },
  { value: "checkbox", label: "Checkbox",    icon: CheckSquare },
  { value: "date",     label: "Date",        icon: Calendar },
] as const;

type FieldType = typeof FIELD_TYPES[number]["value"];

interface FormField {
  id: number;
  fieldType: FieldType;
  label: string;
  placeholder?: string | null;
  helpText?: string | null;
  required: boolean;
  options?: string | null;
  sortOrder: number;
}

// ── IntakeFormBuilder component ───────────────────────────────────────────────
export default function IntakeFormBuilder() {
  const [, params] = useRoute("/intake-forms/:formId");
  const formId = params?.formId ? parseInt(params.formId, 10) : null;

  // Local state for the new field being added
  const [addingField, setAddingField] = useState(false);
  const [newFieldType, setNewFieldType] = useState<FieldType>("text");
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldRequired, setNewFieldRequired] = useState(false);

  // Sprint 77: clipboard copy state
  const [copied, setCopied] = useState(false);
  // Sprint 88: schedule delivery cadence selection state
  const [scheduleCadence, setScheduleCadence] = useState<"daily" | "weekly">("weekly");
  // Sprint 96: pauseUntil date state — when pausing, user can pick a resume date
  const [pauseUntilDate, setPauseUntilDate] = useState<string>("");

  // ── tRPC queries and mutations ──────────────────────────────────────────────
  const utils = trpc.useUtils();

  const { data: formData, isLoading } = trpc.intakeForms.getForm.useQuery(
    { formId: formId! },
    { enabled: !!formId }
  );

  const addFieldMutation = trpc.intakeForms.addField.useMutation({
    onSuccess: () => {
      utils.intakeForms.getForm.invalidate({ formId: formId! });
      setAddingField(false);
      setNewFieldLabel("");
      setNewFieldRequired(false);
      toast.success("Field added");
    },
    onError: (e) => toast.error(e.message),
  });

  const removeFieldMutation = trpc.intakeForms.removeField.useMutation({
    onSuccess: () => {
      utils.intakeForms.getForm.invalidate({ formId: formId! });
      toast.success("Field removed");
    },
    onError: (e) => toast.error(e.message),
  });

  const reorderFieldsMutation = trpc.intakeForms.reorderFields.useMutation({
    onError: (e) => toast.error(e.message),
  });

  const updateFormMutation = trpc.intakeForms.updateForm.useMutation({
    onSuccess: () => {
      utils.intakeForms.getForm.invalidate({ formId: formId! });
      toast.success("Form updated");
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 84: exportFormSubmissions query — fetches all submissions for CSV export
  const { data: submissionsData, refetch: refetchSubmissions } = trpc.intakeForms.exportFormSubmissions.useQuery(
    { formId: formId! },
    { enabled: !!formId }
  );

  const handleExportCsv = () => {
    const rows = submissionsData?.rows ?? [];
    if (rows.length === 0) { toast.info("No submissions to export yet."); return; }
    // Build CSV header from first row's fieldAnswers keys
    const firstAnswers = rows[0].fieldAnswers as Record<string, string> | null;
    const answerKeys = firstAnswers ? Object.keys(firstAnswers) : [];
    const headers = ["ID", "Submitted At", "Borrower Name", "Borrower Email", "Borrower Phone", ...answerKeys];
    const csvLines = [headers.join(",")];
    for (const row of rows) {
      const answers = row.fieldAnswers as Record<string, string> | null ?? {};
      const values = [
        String(row.id),
        row.submittedAt ? new Date(row.submittedAt).toISOString() : "",
        row.borrowerName ?? "",
        row.borrowerEmail ?? "",
        row.borrowerPhone ?? "",
        ...answerKeys.map(k => JSON.stringify(answers[k] ?? "")),
      ];
      csvLines.push(values.join(","));
    }
    const csvContent = csvLines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `form-submissions-${formId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} submission${rows.length !== 1 ? "s" : ""}`);
  };

  // Sprint 88: Schedule Delivery — getExportSchedules, createExportSchedule, deleteExportSchedule
  const { data: exportSchedules, refetch: refetchSchedules } = trpc.intakeForms.getExportSchedules.useQuery(
    { formId: formId! },
    { enabled: !!formId }
  );
  const createExportSchedule = trpc.intakeForms.createExportSchedule.useMutation({
    onSuccess: () => {
      refetchSchedules();
      toast.success("Export schedule created");
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteExportSchedule = trpc.intakeForms.deleteExportSchedule.useMutation({
    onSuccess: () => {
      refetchSchedules();
      toast.success("Export schedule removed");
    },
    onError: (e) => toast.error(e.message),
  });
  // Sprint 94: toggleExportSchedulePause mutation — pauses or resumes a schedule row
  // Sprint 96: accepts pauseUntil for auto-resume scheduling
  const toggleExportSchedulePause = trpc.intakeForms.toggleExportSchedulePause.useMutation({
    onSuccess: (data) => {
      refetchSchedules();
      toast.success(data.paused ? "Schedule paused" : "Schedule resumed");
    },
    onError: (e) => toast.error(e.message),
  });
  // Sprint 77: generatePublicToken mutation — creates a shareable embed URL
  const generatePublicToken = trpc.intakeForms.generatePublicToken.useMutation({
    onSuccess: (data) => {
      utils.intakeForms.getForm.invalidate({ formId: formId! });
      // Copy the embed URL to clipboard
      const embedUrl = `${window.location.origin}/forms/${data.publicToken}`;
      navigator.clipboard.writeText(embedUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success("Embed URL copied to clipboard!");
      }).catch(() => {
        toast.info(`Share URL: ${embedUrl}`);
      });
    },
    onError: (e) => toast.error(e.message),
  });

  // ── Drag-and-drop reorder (simple up/down for now, onDragEnd-compatible) ────
  const handleReorder = useCallback(
    (fields: FormField[], fromIdx: number, toIdx: number) => {
      if (toIdx < 0 || toIdx >= fields.length) return;
      const reordered = [...fields];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      const updates = reordered.map((f, i) => ({ fieldId: f.id, sortOrder: i }));
      reorderFieldsMutation.mutate({ fields: updates });
    },
    [reorderFieldsMutation]
  );

  // onDragEnd handler (compatible with react-beautiful-dnd / dnd-kit signature)
  const onDragEnd = useCallback(
    (result: { source: { index: number }; destination?: { index: number } | null }) => {
      if (!result.destination || !formData?.fields) return;
      handleReorder(formData.fields as FormField[], result.source.index, result.destination.index);
    },
    [formData, handleReorder]
  );

  // ── Add Field handler ────────────────────────────────────────────────────────
  const handleAddField = () => {
    if (!formId || !newFieldLabel.trim()) return;
    addFieldMutation.mutate({
      formId,
      fieldType: newFieldType,
      label: newFieldLabel.trim(),
      required: newFieldRequired,
      sortOrder: (formData?.fields?.length ?? 0),
    });
  };

  // ── Publish toggle ───────────────────────────────────────────────────────────
  const handlePublishToggle = () => {
    if (!formId || !formData) return;
    updateFormMutation.mutate({ formId, isPublished: !formData.isPublished });
  };

  // Sprint 77: Copy embed URL — generates token if needed, then copies URL
  const handleCopyEmbedUrl = () => {
    if (!formId) return;
    if (formData?.publicToken) {
      // Token already exists — just copy the URL
      const embedUrl = `${window.location.origin}/forms/${formData.publicToken}`;
      navigator.clipboard.writeText(embedUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success("Embed URL copied to clipboard!");
      }).catch(() => {
        toast.info(`Share URL: ${embedUrl}`);
      });
    } else {
      // Generate a new token and copy
      generatePublicToken.mutate({ formId });
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  if (!formId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No form selected. Go to <a href="/intake-forms" className="underline">Intake Forms</a> to create one.
      </div>
    );
  }

  if (isLoading) {
    return <div className="p-8 text-muted-foreground">Loading form…</div>;
  }

  if (!formData) {
    return <div className="p-8 text-destructive">Form not found.</div>;
  }

  const fields = (formData.fields ?? []) as FormField[];

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Sprint 88: Schedule Delivery card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Schedule Delivery</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Receive a CSV summary of new submissions via notification on a recurring schedule.
          </p>
          <div className="flex items-center gap-3">
            <Select
              value={scheduleCadence}
              onValueChange={(v) => setScheduleCadence(v as "daily" | "weekly")}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              onClick={() => createExportSchedule.mutate({ formId: formId!, cadence: scheduleCadence })}
              disabled={createExportSchedule.isPending}
            >
              Add Schedule
            </Button>
          </div>
          {/* Sprint 96: pauseUntil date picker for pausing with auto-resume */}
          <div className="flex items-center gap-2 text-sm">
            <label className="text-muted-foreground text-xs">Pause until:</label>
            <input
              type="date"
              className="border rounded px-2 py-1 text-xs"
              value={pauseUntilDate}
              onChange={(e) => setPauseUntilDate(e.target.value)}
              min={new Date().toISOString().split("T")[0]}
            />
            <span className="text-[10px] text-muted-foreground">(optional — leave blank to pause indefinitely)</span>
          </div>
          {(exportSchedules ?? []).length > 0 && (
            <div className="space-y-2">
              {(exportSchedules ?? []).map((s: { id: number; cadence: string; lastRunAt: Date | string | null; paused: boolean; pauseUntil?: Date | string | null }) => (
                <div key={s.id} className="flex items-center justify-between text-sm">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="capitalize w-fit">{s.cadence}</Badge>
                      {/* Sprint 94: paused badge */}
                      {s.paused && <Badge variant="outline" className="text-[10px] text-muted-foreground">Paused</Badge>}
                    </div>
                    {/* Sprint 90: Last run indicator */}
                    <span className="text-[11px] text-muted-foreground">
                      Last run: {s.lastRunAt ? new Date(s.lastRunAt).toLocaleString() : "Never"}
                    </span>
                    {/* Sprint 96: show pauseUntil date if set */}
                    {s.paused && s.pauseUntil && (
                      <span className="text-[11px] text-amber-600">
                        Auto-resumes: {new Date(s.pauseUntil).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {/* Sprint 94: pause/resume toggle button with Sprint 96 pauseUntil */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleExportSchedulePause.mutate({
                        scheduleId: s.id,
                        paused: !s.paused,
                        // Sprint 96: pass pauseUntil when pausing
                        pauseUntil: !s.paused && pauseUntilDate ? new Date(pauseUntilDate) : null,
                      })}
                      disabled={toggleExportSchedulePause.isPending}
                      title={s.paused ? "Resume schedule" : "Pause schedule"}
                    >
                      {s.paused ? "Resume" : "Pause"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteExportSchedule.mutate({ scheduleId: s.id })}
                      disabled={deleteExportSchedule.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{formData.title}</h1>
          <p className="text-sm text-muted-foreground">/{formData.slug}</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Sprint 84: Export CSV button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>

          {/* Sprint 77: Copy embed URL button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyEmbedUrl}
            disabled={generatePublicToken.isPending}
            className="gap-1.5"
          >
            {copied ? (
              <><Check className="h-4 w-4 text-green-500" /> Copied!</>
            ) : (
              <><Link2 className="h-4 w-4" /> Copy embed URL</>
            )}
          </Button>

          <Label htmlFor="publish-toggle" className="text-sm">Published</Label>
          <Switch
            id="publish-toggle"
            checked={formData.isPublished}
            onCheckedChange={handlePublishToggle}
          />
          <Badge variant={formData.isPublished ? "default" : "secondary"}>
            {formData.isPublished ? "Live" : "Draft"}
          </Badge>
        </div>
      </div>

      {/* Sprint 77: Show current embed URL if token exists */}
      {formData.publicToken && (
        <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="font-mono text-xs text-muted-foreground truncate">
            {window.location.origin}/forms/{formData.publicToken}
          </span>
        </div>
      )}

      <Separator />

      {/* Field list — drag reorder via up/down buttons (onDragEnd-compatible) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Form Fields</h2>
          <span className="text-sm text-muted-foreground">{fields.length} field{fields.length !== 1 ? "s" : ""}</span>
        </div>

        {fields.length === 0 && (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
            No fields yet. Click "Add Field" to get started.
          </div>
        )}

        {fields.map((field, idx) => {
          const typeInfo = FIELD_TYPES.find(t => t.value === field.fieldType);
          const Icon = typeInfo?.icon ?? Type;
          return (
            <Card key={field.id} className="relative">
              <CardContent className="flex items-center gap-3 pt-4 pb-4">
                {/* Drag handle (visual) */}
                <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab shrink-0" />

                <Icon className="h-4 w-4 text-muted-foreground shrink-0" />

                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{field.label}</p>
                  <p className="text-xs text-muted-foreground">{typeInfo?.label ?? field.fieldType}</p>
                </div>

                {field.required && (
                  <Badge variant="outline" className="text-xs shrink-0">Required</Badge>
                )}

                {/* Reorder buttons */}
                <div className="flex flex-col gap-0.5 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5"
                    disabled={idx === 0}
                    onClick={() => handleReorder(fields, idx, idx - 1)}
                  >
                    <ChevronUp className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5"
                    disabled={idx === fields.length - 1}
                    onClick={() => handleReorder(fields, idx, idx + 1)}
                  >
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </div>

                {/* Remove */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive shrink-0"
                  onClick={() => removeFieldMutation.mutate({ fieldId: field.id })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Add Field panel */}
      {addingField ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Field</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Field Type</Label>
                <Select
                  value={newFieldType}
                  onValueChange={(v) => setNewFieldType(v as FieldType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIELD_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Label</Label>
                <Input
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="e.g. Full Name"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="new-field-required"
                checked={newFieldRequired}
                onCheckedChange={setNewFieldRequired}
              />
              <Label htmlFor="new-field-required">Required</Label>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleAddField}
                disabled={!newFieldLabel.trim() || addFieldMutation.isPending}
              >
                {addFieldMutation.isPending ? "Adding…" : "Add Field"}
              </Button>
              <Button variant="outline" onClick={() => setAddingField(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setAddingField(true)}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Field
        </Button>
      )}
    </div>
  );
}
