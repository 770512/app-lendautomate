/**
 * EnvelopeTemplateLibrary
 *
 * Displays all saved envelope templates for the current tenant.
 * Senders can:
 *  - Browse templates with signer roles and field counts
 *  - Create a new envelope pre-populated from a template
 *  - Delete templates they no longer need
 */
import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  LayoutTemplate,
  Plus,
  Trash2,
  PenLine,
  Users,
  FileText,
  ArrowLeft,
  Loader2,
  Send,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

export default function EnvelopeTemplateLibrary() {
  const [, navigate] = useLocation();
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [bulkSendId, setBulkSendId] = useState<number | null>(null);
  const [bulkSendName, setBulkSendName] = useState("");
  const [csvData, setCsvData] = useState("");
  const [bulkRoutingMode, setBulkRoutingMode] = useState<"all_at_once" | "sequential">("all_at_once");

  const { data: templates, isLoading, refetch } = trpc.nativeEsign.listTemplates.useQuery();
  const createFromTemplate = trpc.nativeEsign.createFromTemplate.useMutation();
  const deleteTemplate = trpc.nativeEsign.deleteTemplate.useMutation();
  const bulkSendFromTemplate = trpc.nativeEsign.bulkSendFromTemplate.useMutation();

  const handleBulkSend = async () => {
    if (!bulkSendId || !csvData.trim()) return;
    try {
      const lines = csvData.trim().split("\n").filter(l => l.trim());
      // Skip header if it looks like one
      const startIdx = /^name/i.test(lines[0]) ? 1 : 0;
      const recipients = lines.slice(startIdx).map(line => {
        const [name, email, role] = line.split(",").map(s => s.trim());
        return { name, email, role: role || "signer" };
      });
      await bulkSendFromTemplate.mutateAsync({ templateId: bulkSendId, recipients, routingMode: bulkRoutingMode });
      toast.success(`${recipients.length} envelopes sent successfully.`);
      setBulkSendId(null);
      setCsvData("");
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to send envelopes.");
    }
  };

  const handleUseTemplate = async (templateId: number, templateName: string) => {
    try {
      const result = await createFromTemplate.mutateAsync({ templateId });
      toast.success(`Envelope created from "${templateName}". Add your document and send.`);
      navigate(`/native-esign/${result.envelopeId}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to create envelope from template.");
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteTemplate.mutateAsync({ id: deleteId });
      toast.success("Template deleted.");
      setDeleteId(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to delete template.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/native-esign")}
            className="gap-1.5 text-muted-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-bold flex items-center gap-2">
              <LayoutTemplate className="w-6 h-6 text-primary" />
              Envelope Templates
            </h1>
              <PageHelpButton />
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Reusable templates with pre-configured signer roles and signature fields.
            </p>
          </div>
        </div>
        <Button onClick={() => navigate("/native-esign/new")} className="gap-2">
          <Plus className="w-4 h-4" />
          New Envelope
        </Button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && (!templates || templates.length === 0) && (
        <div className="flex flex-col items-center justify-center h-64 text-center space-y-3">
          <LayoutTemplate className="w-12 h-12 text-muted-foreground/40" />
          <h3 className="font-semibold text-lg">No templates yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            After completing an envelope, click "Save as Template" on the envelope detail page to
            save the signer configuration and field positions for reuse.
          </p>
          <Button variant="outline" onClick={() => navigate("/native-esign")} className="gap-2 mt-2">
            <FileText className="w-4 h-4" />
            View Envelopes
          </Button>
        </div>
      )}

      {/* Template grid */}
      {!isLoading && templates && templates.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <Card key={tpl.id} className="group hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base truncate">{tpl.name}</CardTitle>
                    {tpl.description && (
                      <CardDescription className="text-xs mt-0.5 line-clamp-2">
                        {tpl.description}
                      </CardDescription>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => setDeleteId(tpl.id)}
                    title="Delete template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                {/* Stats row */}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {(tpl as any).signerCount ?? 0} signer{((tpl as any).signerCount ?? 0) !== 1 ? "s" : ""}
                  </span>
                  <span className="flex items-center gap-1">
                    <PenLine className="w-3.5 h-3.5" />
                    {tpl.fieldCount ?? 0} field{(tpl.fieldCount ?? 0) !== 1 ? "s" : ""}
                  </span>
                </div>

                {/* Signer role badges */}
                {tpl.signerRoles && (tpl.signerRoles as unknown as string[]).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {(tpl.signerRoles as unknown as string[]).map((role, i) => (
                      <Badge key={i} variant="secondary" className="text-xs capitalize">
                        {role}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Created date */}
                <p className="text-xs text-muted-foreground">
                  Created {new Date(tpl.createdAt).toLocaleDateString()}
                </p>

                {/* Action buttons */}
                <div className="flex flex-col gap-2">
                  <Button
                    className="w-full gap-2"
                    size="sm"
                    onClick={() => handleUseTemplate(tpl.id, tpl.name)}
                    disabled={createFromTemplate.isPending}
                  >
                    {createFromTemplate.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    Use This Template
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full gap-2"
                    size="sm"
                    onClick={() => { setBulkSendId(tpl.id); setBulkSendName(tpl.name); }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send to Multiple
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the template. Envelopes already created from this
              template will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Send Dialog */}
      <Dialog open={bulkSendId !== null} onOpenChange={(open) => !open && setBulkSendId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Send to Multiple — {bulkSendName}
            </DialogTitle>
            <DialogDescription>
              Paste a CSV with one recipient per line. Format: <code className="bg-muted px-1 rounded text-xs">name,email[,role]</code>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>CSV Data</Label>
              <Textarea
                placeholder={"Alice Smith,alice@example.com,borrower\nBob Jones,bob@example.com"}
                value={csvData}
                onChange={(e) => setCsvData(e.target.value)}
                rows={6}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                Header row (name,email,role) is optional and will be skipped automatically.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Signing Order</Label>
              <Select value={bulkRoutingMode} onValueChange={(v) => setBulkRoutingMode(v as "all_at_once" | "sequential")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all_at_once">All at once (parallel)</SelectItem>
                  <SelectItem value="sequential">Sequential (one by one)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkSendId(null)}>Cancel</Button>
            <Button
              onClick={handleBulkSend}
              disabled={!csvData.trim() || bulkSendFromTemplate.isPending}
              className="gap-2"
            >
              {bulkSendFromTemplate.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Send Envelopes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
