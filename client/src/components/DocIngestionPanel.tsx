/**
 * DocIngestionPanel — AI Document Ingestion UI
 * Sprint 275: submit a document URL for AI ingestion, view job status,
 * and review/apply extracted fields to a loan or deal.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { FileText, Upload, CheckCircle, XCircle, Loader2, Eye } from "lucide-react";

// Sprint 275: status color map for ingestion job statuses
const STATUS_COLORS: Record<string, string> = {
  queued: "bg-slate-100 text-slate-700",
  processing: "bg-amber-100 text-amber-700",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-700",
};

interface DocIngestionPanelProps {
  loanId?: number;
  dealId?: number;
}

export function DocIngestionPanel({ loanId, dealId }: DocIngestionPanelProps) {
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);

  // Sprint 275: list all ingestion jobs for this loan/deal
  const { data: jobs = [], refetch } = trpc.docIngestion.listJobs.useQuery(
    { loanId, dealId },
    { enabled: !!(loanId || dealId) }
  );

  // Sprint 275: get details of the selected job including extractedData
  const { data: jobDetail } = trpc.docIngestion.getJob.useQuery(
    { jobId: selectedJobId! },
    { enabled: selectedJobId !== null }
  );

  // Sprint 275: submit a new document ingestion job via trpc.docIngestion.submitJob
  const submitMutation = trpc.docIngestion.submitJob.useMutation({
    onSuccess: () => {
      toast.success("Document submitted for AI ingestion");
      setFileUrl("");
      setFileName("");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const processMutation = trpc.docIngestion.processJob.useMutation({
    onSuccess: () => {
      toast.success("Document processed — extracted fields available");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const rejectMutation = trpc.docIngestion.rejectJob.useMutation({
    onSuccess: () => {
      toast.success("Job rejected");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const applyToLoanMutation = trpc.docIngestion.applyToLoan.useMutation({
    onSuccess: (data) => toast.success(`Applied ${data.appliedFields.length} field(s) to loan`),
    onError: (err) => toast.error(err.message),
  });

  const applyToDealMutation = trpc.docIngestion.applyToDeal.useMutation({
    onSuccess: (data) => toast.success(`Applied ${data.appliedFields.length} field(s) to deal`),
    onError: (err) => toast.error(err.message),
  });

  function handleSubmit() {
    if (!fileUrl.trim()) { toast.error("File URL is required"); return; }
    submitMutation.mutate({
      fileUrl: fileUrl.trim(),
      fileName: fileName.trim() || "document.pdf",
      mimeType: "application/pdf",
      loanId,
      dealId,
    });
  }

  // Sprint 275: render extracted fields from extractedData
  const extractedFields = jobDetail?.extractedData
    ? Object.entries(jobDetail.extractedData as Record<string, unknown>)
    : [];

  return (
    <div className="space-y-4">
      {/* Submit Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Upload className="h-4 w-4 text-blue-600" />
            Submit Document for AI Ingestion
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label className="text-xs">Document URL</Label>
            <Input
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="https://storage.example.com/doc.pdf"
              className="text-sm"
            />
          </div>
          <div>
            <Label className="text-xs">File Name (optional)</Label>
            <Input
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="e.g. appraisal-report.pdf"
              className="text-sm"
            />
          </div>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={submitMutation.isPending}
            className="gap-1"
          >
            {submitMutation.isPending ? (
              <><Loader2 className="h-3 w-3 animate-spin" /> Submitting…</>
            ) : (
              <><FileText className="h-3 w-3" /> Submit</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Job List */}
      {jobs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Ingestion Jobs ({jobs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between gap-2 rounded-md border p-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate font-medium">{job.fileName}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge className={`text-[10px] px-1.5 ${STATUS_COLORS[job.status] ?? ""}`}>
                    {job.status}
                  </Badge>
                  {job.status === "queued" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[10px] px-2"
                      onClick={() => processMutation.mutate({ jobId: job.id })}
                      disabled={processMutation.isPending}
                    >
                      Process
                    </Button>
                  )}
                  {job.status === "completed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[10px] px-2 gap-1"
                      onClick={() => setSelectedJobId(job.id === selectedJobId ? null : job.id)}
                    >
                      <Eye className="h-2.5 w-2.5" />
                      {job.id === selectedJobId ? "Hide" : "Review"}
                    </Button>
                  )}
                  {(job.status === "queued" || job.status === "processing") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 text-[10px] px-2 text-red-500"
                      onClick={() => rejectMutation.mutate({ jobId: job.id })}
                    >
                      <XCircle className="h-2.5 w-2.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Extracted Fields Review */}
      {selectedJobId !== null && jobDetail && extractedFields.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-600" />
              Extracted Fields — {jobDetail.fileName}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-2 text-xs">
              {extractedFields.map(([key, value]) => (
                <div key={key} className="rounded border p-2 bg-muted/30">
                  <div className="font-medium text-muted-foreground capitalize">
                    {key.replace(/([A-Z])/g, " $1").trim()}
                  </div>
                  <div className="mt-0.5 truncate">{String(value ?? "—")}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              {loanId && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7"
                  onClick={() => {
                    const fields: Record<string, string> = {};
                    extractedFields.forEach(([k, v]) => { fields[k] = String(v ?? ""); });
                    applyToLoanMutation.mutate({ jobId: selectedJobId, loanId, fields });
                  }}
                  disabled={applyToLoanMutation.isPending}
                >
                  Apply to Loan
                </Button>
              )}
              {dealId && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7"
                  onClick={() => {
                    const fields: Record<string, string> = {};
                    extractedFields.forEach(([k, v]) => { fields[k] = String(v ?? ""); });
                    applyToDealMutation.mutate({ jobId: selectedJobId, dealId, fields });
                  }}
                  disabled={applyToDealMutation.isPending}
                >
                  Apply to Deal
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {jobs.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-4">
          No ingestion jobs yet. Submit a document URL above to get started.
        </p>
      )}
    </div>
  );
}

export default DocIngestionPanel;
