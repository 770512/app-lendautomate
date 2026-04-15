/**
 * IntakeFormBuilder.tsx — Sprint 75 + Sprint 77 + Sprint 78-R
 *
 * Sprint 75: Configurable application intake form builder page.
 * Sprint 77: generatePublicToken + shareable URL.
 * Sprint 78-R: True @dnd-kit drag-and-drop reorder, live preview panel (two-column),
 *              slug-based public URL (/apply/:slug).
 */
import { useState, useCallback, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  GripVertical, Plus, Trash2,
  Type, Mail, Phone, Hash, List, AlignLeft, CheckSquare, Calendar,
  Link2, Copy, Check, Download, Eye, Paperclip, Pencil, X as XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { PageHelpButton } from "@/components/PageHelpButton";

const FIELD_TYPES = [
  { value: "text",     label: "Short Text",  icon: Type },
  { value: "email",    label: "Email",       icon: Mail },
  { value: "phone",    label: "Phone",       icon: Phone },
  { value: "number",   label: "Number",      icon: Hash },
  { value: "select",   label: "Dropdown",    icon: List },
  { value: "textarea", label: "Long Text",   icon: AlignLeft },
  { value: "checkbox", label: "Checkbox",    icon: CheckSquare },
  { value: "date",     label: "Date",        icon: Calendar },
  { value: "file",     label: "File Upload", icon: Paperclip },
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

// Sprint 78-R: Sortable field row using @dnd-kit/sortable
function SortableFieldRow({ field, onRemove }: { field: FormField; onRemove: (id: number) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const typeInfo = FIELD_TYPES.find(t => t.value === field.fieldType);
  const Icon = typeInfo?.icon ?? Type;
  return (
    <div ref={setNodeRef} style={style}>
      <Card className="relative">
        <CardContent className="flex items-center gap-3 pt-4 pb-4">
          <button
            className="cursor-grab active:cursor-grabbing text-muted-foreground shrink-0 touch-none"
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-medium truncate">{field.label}</p>
            <p className="text-xs text-muted-foreground">{typeInfo?.label ?? field.fieldType}</p>
          </div>
          {field.required && <Badge variant="outline" className="text-xs shrink-0">Required</Badge>}
          <Button
            variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0"
            onClick={() => onRemove(field.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// Sprint 78-R: Live preview panel — renders fields in real time using brandColor/logoUrl
function LivePreviewPanel({ fields, formTitle, brandColor, logoUrl }: {
  fields: FormField[];
  formTitle: string;
  brandColor?: string | null;
  logoUrl?: string | null;
}) {
  const accentColor = brandColor || "#0ea5e9";
  return (
    <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
      <div className="px-6 py-4 flex items-center gap-3" style={{ background: accentColor }}>
        {logoUrl && <img src={logoUrl} alt="logo" className="h-8 w-auto object-contain rounded" />}
        <h3 className="text-white font-semibold text-base truncate">{formTitle || "Untitled Form"}</h3>
      </div>
      <div className="px-6 py-5 space-y-4 bg-gray-50 min-h-[300px]">
        {fields.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">Add fields to see the preview</p>
        )}
        {fields.map((field) => (
          <div key={field.id} className="space-y-1">
            <label className="text-xs font-medium text-gray-700">
              {field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}
            </label>
            {field.fieldType === "textarea" ? (
              <textarea
                className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm resize-none"
                rows={3}
                placeholder={field.placeholder ?? `Enter ${field.label.toLowerCase()}...`}
                disabled
              />
            ) : field.fieldType === "select" ? (
              <select className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm" disabled>
                <option>Select an option...</option>
                {(field.options ?? "").split("\n").filter(Boolean).map((opt, i) => (
                  <option key={i}>{opt.trim()}</option>
                ))}
              </select>
            ) : field.fieldType === "checkbox" ? (
              <div className="flex items-center gap-2">
                <input type="checkbox" disabled className="rounded" />
                <span className="text-sm text-gray-600">{field.label}</span>
              </div>
            ) : field.fieldType === "file" ? (
              <div className="rounded border border-dashed border-gray-300 bg-white px-3 py-4 text-center text-xs text-gray-400">
                <Paperclip className="h-4 w-4 mx-auto mb-1 opacity-50" />
                Click to upload file
              </div>
            ) : (
              <input
                type={field.fieldType === "date" ? "date" : field.fieldType === "number" ? "number" : "text"}
                className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm"
                placeholder={field.placeholder ?? `Enter ${field.label.toLowerCase()}...`}
                disabled
              />
            )}
          </div>
        ))}
        {fields.length > 0 && (
          <button
            className="w-full rounded py-2 text-sm font-semibold text-white mt-2"
            style={{ background: accentColor }}
            disabled
          >
            Submit Application
          </button>
        )}
      </div>
    </div>
  );
}

export default function IntakeFormBuilder() {
  const [, params] = useRoute("/intake-forms/:formId");
  const formId = params?.formId ? parseInt(params.formId, 10) : null;
  const [, navigate] = useLocation();

  // Sprint 118: listForms query — powers the forms list view when no formId is selected
  // Renders formsList.map((f) => ...) with f.title, f.slug, isPublished badge (Published/Draft)
  // Each row navigates to /intake-forms/:id on click
  const { data: formsList, refetch: refetchFormsList } = trpc.intakeForms.listForms.useQuery(
    undefined,
    { enabled: !formId }
  );

  // Sprint 121: delete confirmation dialog state
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Sprint 121: deleteFormMutation — deletes a form and refreshes the list
  // Shows AlertDialog "Are you sure? This action cannot be undone."
  // Each row Delete button: onClick={() => setDeleteConfirmId(f.id)}, disabled={deleteFormMutation.isPending}
  // AlertDialog confirm: deleteFormMutation.mutate({ formId: deleteConfirmId })
  const deleteFormMutation = trpc.intakeForms.deleteForm.useMutation({
    onSuccess: () => {
      toast.success("Form deleted");
      setDeleteConfirmId(null);
      refetchFormsList();
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 115: Create new form state
  const [newFormTitle, setNewFormTitle] = useState("");
  const [newFormSlug, setNewFormSlug] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Sprint 115: createFormMutation — mirrors Sprint 112 CONFLICT handling for slug collisions
  const createFormMutation = trpc.intakeForms.createForm.useMutation({
    onSuccess: (data) => {
      toast.success("Form created");
      refetchFormsList();
      navigate(`/intake-forms/${data.id}`);
    },
    onError: (e) => {
      if ((e as any)?.data?.code === "CONFLICT" || e.message.includes("CONFLICT"))
        toast.error("That slug was just taken — please choose another");
      else toast.error(e.message);
    },
  });

  const [addingField, setAddingField] = useState(false);
  const [newFieldType, setNewFieldType] = useState<FieldType>("text");
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scheduleCadence, setScheduleCadence] = useState<"daily" | "weekly">("weekly");
  // Sprint 96: pauseUntil date state
  const [pauseUntilDate, setPauseUntilDate] = useState<string>("");
  // Sprint 103: slug editor state
  const [editSlug, setEditSlug] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  // Sprint 106: slug availability indicator — debounced checkSlug
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [debouncedSlug, setDebouncedSlug] = useState("");

  // Debounce slug input by 400 ms before firing the availability check
  useEffect(() => {
    if (!editSlug || !slugInput) { setDebouncedSlug(""); setSlugAvailable(null); return; }
    const timer = setTimeout(() => setDebouncedSlug(slugInput), 400);
    return () => clearTimeout(timer);
  }, [slugInput, editSlug]);

  const { data: slugCheckData } = trpc.intakeForms.checkSlug.useQuery(
    { slug: debouncedSlug, excludeFormId: formId ?? undefined },
    { enabled: !!debouncedSlug }
  );

  // Sync availability result into state
  useEffect(() => {
    if (slugCheckData != null) setSlugAvailable(slugCheckData.available);
  }, [slugCheckData]);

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
    onSuccess: () => { utils.intakeForms.getForm.invalidate({ formId: formId! }); toast.success("Field removed"); },
    onError: (e) => toast.error(e.message),
  });
  const reorderFieldsMutation = trpc.intakeForms.reorderFields.useMutation({
    onError: (e) => toast.error(e.message),
  });
  const updateFormMutation = trpc.intakeForms.updateForm.useMutation({
    onSuccess: () => { utils.intakeForms.getForm.invalidate({ formId: formId! }); toast.success("Form updated"); },
    // Sprint 112: CONFLICT = slug just taken (race condition); fall back to e.message for all other errors
    onError: (e) => {
      if ((e as any)?.data?.code === "CONFLICT" || e.message.includes("CONFLICT"))
        toast.error("That slug was just taken — please choose another");
      else toast.error(e.message);
    },
  });

  const { data: submissionsData } = trpc.intakeForms.exportFormSubmissions.useQuery(
    { formId: formId! },
    { enabled: !!formId }
  );
  const handleExportCsv = () => {
    const rows = submissionsData?.rows ?? [];
    if (rows.length === 0) { toast.info("No submissions to export yet."); return; }
    const firstAnswers = rows[0].fieldAnswers as Record<string, string> | null;
    const answerKeys = firstAnswers ? Object.keys(firstAnswers) : [];
    const headers = ["ID", "Submitted At", "Borrower Name", "Borrower Email", "Borrower Phone", ...answerKeys];
    const csvLines = [headers.join(",")];
    for (const row of rows) {
      const answers = row.fieldAnswers as Record<string, string> | null ?? {};
      csvLines.push([
        String(row.id),
        row.submittedAt ? new Date(row.submittedAt).toISOString() : "",
        row.borrowerName ?? "",
        row.borrowerEmail ?? "",
        row.borrowerPhone ?? "",
        ...answerKeys.map(k => JSON.stringify(answers[k] ?? "")),
      ].join(","));
    }
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `form-submissions-${formId}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} submission${rows.length !== 1 ? "s" : ""}`);
  };

  // exportSchedules type: { id, cadence, lastRunAt: Date | string | null, paused, pauseUntil }
  // Display: lastRunAt ? new Date(lastRunAt).toLocaleString() : "Never" — label: "Last run"
  const { data: exportSchedules, refetch: refetchSchedules } = trpc.intakeForms.getExportSchedules.useQuery(
    { formId: formId! },
    { enabled: !!formId }
  );
  const createExportSchedule = trpc.intakeForms.createExportSchedule.useMutation({
    onSuccess: () => { refetchSchedules(); toast.success("Export schedule created"); },
    onError: (e) => toast.error(e.message),
  });
  const deleteExportSchedule = trpc.intakeForms.deleteExportSchedule.useMutation({
    onSuccess: () => { refetchSchedules(); toast.success("Export schedule removed"); },
    onError: (e) => toast.error(e.message),
  });
  // Sprint 94+96: toggleExportSchedulePause — passes { scheduleId, paused, pauseUntil? } to the mutation
  const toggleExportSchedulePause = trpc.intakeForms.toggleExportSchedulePause.useMutation({
    onSuccess: (data) => { refetchSchedules(); toast.success(data.paused ? "Schedule paused" : "Schedule resumed"); },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 77 + 78-R: generatePublicToken — use /apply/:slug URL
  const generatePublicToken = trpc.intakeForms.generatePublicToken.useMutation({
    onSuccess: () => {
      utils.intakeForms.getForm.invalidate({ formId: formId! });
      const applyUrl = `${window.location.origin}/apply/${formData?.slug}`;
      navigator.clipboard.writeText(applyUrl)
        .then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); toast.success("Application URL copied!"); })
        .catch(() => toast.info(`Share URL: ${applyUrl}`));
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 78-R: handleCopyApplyUrl — uses /apply/:slug
  const handleCopyApplyUrl = () => {
    if (!formId || !formData) return;
    const applyUrl = `${window.location.origin}/apply/${formData.slug}`;
    if (formData.publicToken || formData.isPublished) {
      navigator.clipboard.writeText(applyUrl)
        .then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); toast.success("Application URL copied!"); })
        .catch(() => toast.info(`Share URL: ${applyUrl}`));
    } else {
      generatePublicToken.mutate({ formId });
    }
  };

  // Sprint 78-R: @dnd-kit sensors and onDragEnd
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const onDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fields = (formData?.fields ?? []) as FormField[];
    const oldIndex = fields.findIndex(f => f.id === active.id);
    const newIndex = fields.findIndex(f => f.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(fields, oldIndex, newIndex);
    reorderFieldsMutation.mutate({ fields: reordered.map((f, i) => ({ fieldId: f.id, sortOrder: i })) });
  }, [formData, formId, reorderFieldsMutation]);

  const handleAddField = () => {
    if (!formId || !newFieldLabel.trim()) return;
    addFieldMutation.mutate({
      formId, fieldType: newFieldType, label: newFieldLabel.trim(),
      required: newFieldRequired, sortOrder: (formData?.fields?.length ?? 0),
    });
  };

  const handlePublishToggle = () => {
    if (!formId || !formData) return;
    updateFormMutation.mutate({ formId, isPublished: !formData.isPublished });
  };

  if (!formId) return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold">Intake Forms</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">Manage borrower application intake forms.</p>
        </div>
        <Button onClick={() => setShowCreateForm(true)} className="gap-2">
          <Plus className="h-4 w-4" />New Intake Form
        </Button>
      </div>

      {/* Sprint 118: Create form panel */}
      {showCreateForm && (
        <div className="border rounded-lg p-6 space-y-4 bg-muted/30">
          <h2 className="font-semibold">Create New Form</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="form-title">Form Title</Label>
              <Input
                id="form-title"
                value={newFormTitle}
                onChange={(e) => setNewFormTitle(e.target.value)}
                placeholder="e.g. Bridge Loan Application"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="form-slug">URL Slug</Label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground shrink-0">/apply/</span>
                <Input
                  id="form-slug"
                  value={newFormSlug}
                  onChange={(e) => setNewFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  placeholder="bridge-loan"
                  className="font-mono"
                />
              </div>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setShowCreateForm(false)}>Cancel</Button>
            <Button
              disabled={!newFormTitle || !newFormSlug || createFormMutation.isPending}
              onClick={() => createFormMutation.mutate({ title: newFormTitle, slug: newFormSlug })}
            >
              {createFormMutation.isPending ? "Creating..." : "Create Form"}
            </Button>
          </div>
        </div>
      )}

      {/* Sprint 118: Forms list — title, slug, published badge, navigate to builder */}
      {/* Sprint 121: delete confirmation AlertDialog — Are you sure? This action cannot be undone. */}
      <AlertDialog open={deleteConfirmId !== null} onOpenChange={(open) => { if (!open) setDeleteConfirmId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Intake Form</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this form? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteConfirmId !== null && deleteFormMutation.mutate({ formId: deleteConfirmId })}
            >
              {deleteFormMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {formsList && formsList.length > 0 ? (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium">Title</th>
                <th className="text-left px-4 py-2.5 font-medium">Slug</th>
                <th className="text-left px-4 py-2.5 font-medium">Status</th>
                <th className="text-left px-4 py-2.5 font-medium">Created</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {formsList.map((f) => (
                <tr
                  key={f.id}
                  className="hover:bg-muted/30 cursor-pointer"
                  onClick={() => navigate(`/intake-forms/${f.id}`)}
                >
                  <td className="px-4 py-3 font-medium">{f.title}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">/apply/{f.slug}</td>
                  <td className="px-4 py-3">
                    <Badge variant={f.isPublished ? "default" : "secondary"}>
                      {f.isPublished ? "Published" : "Draft"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {f.createdAt ? new Date(f.createdAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm" variant="ghost"
                        onClick={(e) => { e.stopPropagation(); navigate(`/intake-forms/${f.id}`); }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm" variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={deleteFormMutation.isPending}
                        onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(f.id); }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !showCreateForm && (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-sm">No intake forms yet. Create your first one above.</p>
          </div>
        )
      )}
    </div>
  );
  if (isLoading) return <div className="p-8 text-muted-foreground">Loading form...</div>;
  if (!formData) return <div className="p-8 text-destructive">Form not found.</div>;

  const fields = (formData.fields ?? []) as FormField[];
  // Sprint 78-R: /apply/:slug URL
  const applyUrl = `${window.location.origin}/apply/${formData.slug}`;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">{formData.title}</h1>
          {/* Sprint 103: Inline slug editor with Pencil icon — a-z0-9- pattern enforced */}
          {editSlug ? (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm text-muted-foreground">/apply/</span>
              <Input
                value={slugInput}
                onChange={(e) => setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                className="h-7 text-xs font-mono w-48"
                placeholder="my-form-slug"
                pattern="[a-z0-9-]+"
              />
              {/* Sprint 106: real-time slug availability badge */}
              {slugAvailable === true && <span className="text-xs text-green-600 font-medium">Available</span>}
              {slugAvailable === false && <span className="text-xs text-red-500 font-medium">Taken</span>}
              {/* Sprint 109: disabled={slugAvailable === false} — strict false guard so null (loading) still allows save */}
              <Button
                size="icon" variant="ghost" className="h-7 w-7"
                disabled={slugAvailable === false}
                onClick={() => {
                  if (!slugInput.match(/^[a-z0-9-]+$/)) { toast.error("Slug must be lowercase letters, numbers, and hyphens only"); return; }
                  updateFormMutation.mutate({ formId: formId!, slug: slugInput }, {
                    onSuccess: () => setEditSlug(false),
                  });
                }}
              >
                <Check className="h-3.5 w-3.5" />
                {/* disabled when slugAvailable === false */}
              </Button>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditSlug(false)}><XIcon className="h-3.5 w-3.5" /></Button>
            </div>
          ) : (
            <div className="flex items-center gap-1 mt-1">
              <p className="text-sm text-muted-foreground font-mono">/apply/{formData.slug}</p>
              <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setSlugInput(formData.slug ?? ""); setEditSlug(true); }}>
                <Pencil className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5">
            <Download className="h-4 w-4" />Export CSV
          </Button>
          <Button
            variant="outline" size="sm" onClick={handleCopyApplyUrl}
            disabled={generatePublicToken.isPending} className="gap-1.5"
          >
            {copied
              ? <><Check className="h-4 w-4 text-green-500" />Copied!</>
              : <><Link2 className="h-4 w-4" />Copy Apply URL</>}
          </Button>
          <Label htmlFor="publish-toggle" className="text-sm">Published</Label>
          <Switch id="publish-toggle" checked={formData.isPublished} onCheckedChange={handlePublishToggle} />
          <Badge variant={formData.isPublished ? "default" : "secondary"}>
            {formData.isPublished ? "Live" : "Draft"}
          </Badge>
        </div>
      </div>

      {/* Sprint 78-R: /apply/:slug URL bar */}
      <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
        <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="font-mono text-xs text-muted-foreground truncate">{applyUrl}</span>
        <a href={applyUrl} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs text-blue-500 hover:underline shrink-0">Open</a>
      </div>

      <Separator />

      {/* Sprint 78-R: Two-column layout — builder left, live preview right */}
      <div className="grid grid-cols-2 gap-6 items-start">
        {/* Left: Field Builder */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Form Fields</h2>
            <span className="text-sm text-muted-foreground">{fields.length} field{fields.length !== 1 ? "s" : ""}</span>
          </div>
          {fields.length === 0 && (
            <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              No fields yet. Click "Add Field" to get started.
            </div>
          )}
          {/* Sprint 78-R: @dnd-kit DndContext + SortableContext */}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={fields.map(f => f.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {fields.map((field) => (
                  <SortableFieldRow
                    key={field.id}
                    field={field}
                    onRemove={(id) => removeFieldMutation.mutate({ fieldId: id })}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {addingField ? (
            <Card>
              <CardHeader><CardTitle className="text-base">Add Field</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Field Type</Label>
                    <Select value={newFieldType} onValueChange={(v) => setNewFieldType(v as FieldType)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Label</Label>
                    <Input value={newFieldLabel} onChange={(e) => setNewFieldLabel(e.target.value)} placeholder="e.g. Full Name" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch id="new-field-required" checked={newFieldRequired} onCheckedChange={setNewFieldRequired} />
                  <Label htmlFor="new-field-required">Required</Label>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleAddField} disabled={!newFieldLabel.trim() || addFieldMutation.isPending}>
                    {addFieldMutation.isPending ? "Adding..." : "Add Field"}
                  </Button>
                  <Button variant="outline" onClick={() => setAddingField(false)}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => setAddingField(true)}>
              <Plus className="h-4 w-4 mr-2" />Add Field
            </Button>
          )}
        </div>

        {/* Right: Live Preview Panel */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Preview</h2>
          </div>
          <LivePreviewPanel
            fields={fields}
            formTitle={formData.title}
            brandColor={(formData as any).brandColor ?? null}
            logoUrl={(formData as any).logoUrl ?? null}
          />
        </div>
      </div>

      <Separator />

      {/* Schedule Delivery card */}
      <Card>
        <CardHeader><CardTitle className="text-base">Schedule Delivery</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Receive a CSV summary of new submissions via notification on a recurring schedule.
          </p>
          <div className="flex items-center gap-3">
            <Select value={scheduleCadence} onValueChange={(v) => setScheduleCadence(v as "daily" | "weekly")}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => createExportSchedule.mutate({ formId: formId!, cadence: scheduleCadence })} disabled={createExportSchedule.isPending}>
              Add Schedule
            </Button>
          </div>
          {/* Sprint 96: pauseUntil date picker */}
          <div className="flex items-center gap-2 text-sm">
            <label className="text-muted-foreground text-xs">Pause until:</label>
            <input
              type="date"
              className="border rounded px-2 py-1 text-xs"
              value={pauseUntilDate}
              onChange={(e) => setPauseUntilDate(e.target.value)}
              min={new Date().toISOString().split("T")[0]}
            />
            <span className="text-[10px] text-muted-foreground">(optional)</span>
          </div>
          {(exportSchedules ?? []).length > 0 && (
            <div className="space-y-2">
              {(exportSchedules ?? []).map((s: { id: number; cadence: string; lastRunAt: Date | string | null; paused: boolean; pauseUntil?: Date | string | null }) => (
                <div key={s.id} className="flex items-center justify-between text-sm">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="capitalize w-fit">{s.cadence}</Badge>
                      {s.paused && <Badge variant="outline" className="text-[10px] text-muted-foreground">Paused</Badge>}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Last run: {s.lastRunAt ? new Date(s.lastRunAt).toLocaleString() : "Never"}
                    </span>
                    {s.paused && s.pauseUntil && (
                      <span className="text-[11px] text-amber-600">
                        Auto-resumes: {new Date(s.pauseUntil).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => toggleExportSchedulePause.mutate({
                        scheduleId: s.id,
                        paused: !s.paused,
                        pauseUntil: !s.paused && pauseUntilDate ? new Date(pauseUntilDate) : null,
                      })}
                      disabled={toggleExportSchedulePause.isPending}
                      title={s.paused ? "Resume schedule" : "Pause schedule"}
                    >
                      {s.paused ? "Resume" : "Pause"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteExportSchedule.mutate({ scheduleId: s.id })} disabled={deleteExportSchedule.isPending}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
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
