import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, FileText, Eye, Download, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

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

interface Props {
  open: boolean;
  onClose: () => void;
  dealId?: number;
  loanId?: number;
  loanNumber?: string;
  onGenerated?: () => void;
}

export function GenerateDocDialog({ open, onClose, dealId, loanId, loanNumber, onGenerated }: Props) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [docName, setDocName] = useState("");
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [generated, setGenerated] = useState<any>(null);

  const { data: templates = [], isLoading: loadingTemplates } = trpc.docTemplates.list.useQuery();

  const previewQuery = trpc.docTemplates.preview.useQuery(
    { templateId: Number(selectedTemplateId), dealId, loanId },
    { enabled: !!selectedTemplateId }
  );

  // Sync preview HTML when query data changes
  if (previewQuery.data && previewQuery.data.renderedHtml !== previewHtml) {
    setPreviewHtml(previewQuery.data.renderedHtml);
  }

  const generateMutation = trpc.docTemplates.generate.useMutation({
    onSuccess: (doc: any) => {
      setGenerated(doc);
      toast.success("Document generated successfully");
      onGenerated?.();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const generatePdfMutation = trpc.docTemplates.generatePdf.useMutation({
    onSuccess: (result: any) => {
      // Trigger browser download via the S3 URL
      const a = document.createElement("a");
      a.href = result.url;
      a.download = result.fileName;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success("PDF downloaded successfully");
    },
    onError: (e: any) => toast.error(`PDF generation failed: ${e.message}`),
  });

  function handleGenerate() {
    if (!selectedTemplateId) return;
    generateMutation.mutate({
      templateId: Number(selectedTemplateId),
      dealId,
      loanId,
      docName: docName || undefined,
    });
  }

  function handleDownload() {
    if (!generated) return;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;line-height:1.6}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px}</style></head><body>${generated.renderedHtml}</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${generated.name}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleClose() {
    setSelectedTemplateId("");
    setDocName("");
    setPreviewHtml(null);
    setGenerated(null);
    onClose();
  }

  const selectedTemplate = templates.find((t: any) => String(t.id) === selectedTemplateId);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Generate Document
            {loanNumber && <Badge variant="outline" className="ml-2 font-mono">{loanNumber}</Badge>}
          </DialogTitle>
        </DialogHeader>

        {generated ? (
          /* ── Success state ── */
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <CheckCircle2 className="w-16 h-16 text-green-500" />
            <div className="text-center">
              <p className="text-lg font-semibold">{generated.name}</p>
              <p className="text-sm text-muted-foreground mt-1">Document generated and saved successfully.</p>
            </div>
            <div className="flex gap-3 flex-wrap justify-center">
              <Button variant="outline" onClick={() => setGenerated(null)}>
                <FileText className="w-4 h-4 mr-2" />
                Generate Another
              </Button>
              <Button variant="outline" onClick={handleDownload}>
                <Download className="w-4 h-4 mr-2" />
                Download HTML
              </Button>
              <Button
                onClick={() => generated && generatePdfMutation.mutate({ generatedDocId: generated.id })}
                disabled={generatePdfMutation.isPending}
              >
                {generatePdfMutation.isPending
                  ? <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  : <Download className="w-4 h-4 mr-2" />}
                {generatePdfMutation.isPending ? "Generating PDF…" : "Download PDF"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden flex gap-4">
            {/* Left: controls */}
            <div className="w-72 flex-shrink-0 flex flex-col gap-4">
              <div className="space-y-1.5">
                <Label>Select Template <span className="text-red-500">*</span></Label>
                {loadingTemplates ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading templates…
                  </div>
                ) : templates.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">
                    No templates found. Create one in Admin → Doc Templates first.
                  </p>
                ) : (
                  <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a template…" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map((t: any) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          <div>
                            <p className="font-medium">{t.name}</p>
                            <p className="text-xs text-muted-foreground">{CATEGORY_LABELS[t.category]}</p>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {selectedTemplate && (
                <div className="border rounded-lg p-3 bg-muted/30 text-sm space-y-1">
                  <p className="font-medium">{selectedTemplate.name}</p>
                  <Badge variant="outline" className="text-xs">{CATEGORY_LABELS[selectedTemplate.category]}</Badge>
                  {selectedTemplate.description && (
                    <p className="text-xs text-muted-foreground">{selectedTemplate.description}</p>
                  )}
                  <div className="pt-1">
                    <p className="text-xs text-muted-foreground font-medium">Merge fields used:</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(selectedTemplate.mergeFields as string[] ?? []).map((f: string) => (
                        <span key={f} className="text-[10px] font-mono bg-primary/10 text-primary px-1.5 py-0.5 rounded">{`{{${f}}}`}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Document Name <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Input
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Auto-generated from template + loan number"
                />
              </div>

              {previewQuery.isLoading && selectedTemplateId && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading preview…
                </div>
              )}
            </div>

            {/* Right: preview */}
            <div className="flex-1 border rounded-xl overflow-hidden flex flex-col">
              <div className="flex items-center gap-2 px-4 py-2 border-b bg-muted/30">
                <Eye className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">Live Preview</span>
                {previewQuery.isLoading && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground ml-auto" />}
              </div>
              {previewHtml ? (
                <div
                  className="flex-1 overflow-y-auto p-6 bg-white text-black prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              ) : (
                <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                  {selectedTemplateId ? "Loading preview…" : "Select a template to preview the merged document"}
                </div>
              )}
            </div>
          </div>
        )}

        {!generated && (
          <DialogFooter>
            <Button variant="outline" onClick={handleClose}>Cancel</Button>
            <Button
              onClick={handleGenerate}
              disabled={!selectedTemplateId || generateMutation.isPending}
            >
              {generateMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileText className="w-4 h-4 mr-2" />}
              Generate & Save
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
