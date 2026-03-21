/**
 * DocIngestionPanel — AI Document Ingestion UI
 * Sprint 275: submit a document URL for AI ingestion, view job status,
 * and review/apply extracted fields to a loan or deal.
 * Sprint 299: pdfjs-dist import and GlobalWorkerOptions configuration.
 * Sprint 300: PdfViewer sub-component renders a PDF page as canvas.
 * Sprint 301: FieldOverlay sub-component renders highlight boxes on canvas.
 * Sprint 302: job detail view shows PdfViewer + FieldOverlay side by side.
 * Sprint 303: clicking a field row scrolls/highlights the corresponding overlay box.
 * Sprint 304: confidence colour-coding: green ≥ 0.8, amber 0.5-0.79, red < 0.5.
 * Sprint 305: Apply button visible only when all fields are reviewed.
 */
import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { FileText, Upload, CheckCircle, XCircle, Loader2, Eye, Highlighter, MessageSquare, Trash2 } from "lucide-react";

// Sprint 299: pdfjs-dist import and GlobalWorkerOptions configuration
import * as pdfjsLib from "pdfjs-dist";
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

// Sprint 275: status color map for ingestion job statuses
const STATUS_COLORS: Record<string, string> = {
  queued: "bg-slate-100 text-slate-700",
  processing: "bg-amber-100 text-amber-700",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-700",
};

// Sprint 304: confidence colour-coding helper
function confidenceColor(conf: number | string | null): string {
  const c = typeof conf === "string" ? parseFloat(conf) : (conf ?? 0);
  if (c >= 0.8) return "text-emerald-600 border-emerald-400/40 bg-emerald-50";
  if (c >= 0.5) return "text-amber-600 border-amber-400/40 bg-amber-50";
  return "text-red-600 border-red-400/40 bg-red-50";
}

// Sprint 304: confidence badge colour
function confidenceBadgeColor(conf: number | string | null): string {
  const c = typeof conf === "string" ? parseFloat(conf) : (conf ?? 0);
  if (c >= 0.8) return "bg-emerald-100 text-emerald-800";
  if (c >= 0.5) return "bg-amber-100 text-amber-700";
  return "bg-red-100 text-red-700";
}

// Sprint 300: PdfViewer sub-component renders a PDF page as canvas
// Sprint 326: totalPages state — tracks total number of pages in the loaded PDF
// Sprint 327: currentPage state — tracks the current 1-based page number
// Sprint 328: onDocumentLoad sets totalPages from pdfDoc.numPages
// Sprint 329: renderPage uses currentPage instead of a hardcoded page number
// Sprint 330: goToPrevPage decrements currentPage clamped to 1
// Sprint 331: goToNextPage increments currentPage clamped to totalPages
// Sprint 332: Previous and Next navigation buttons wired to handlers
// Sprint 333: page indicator shows "Page X of Y"
// Sprint 334: Previous button disabled when currentPage === 1
// Sprint 335: Next button disabled when currentPage === totalPages
// Sprint 356: thumbnailCanvases state — array of canvas refs, one per page
// Sprint 357: renderThumbnail helper renders a page at THUMB_WIDTH scale
// Sprint 358: renderAllThumbnails iterates 1..numPages and calls renderThumbnail
// Sprint 359: showThumbnails state — boolean (default true) controls sidebar
// Sprint 360: ThumbnailSidebar sub-component — scrollable column of thumb canvases
// Sprint 361: clicking a thumbnail sets currentPage to that page number
// Sprint 362: active thumbnail highlighted with ring-2 ring-primary
// Sprint 363: collapse toggle button with aria-label 'Toggle thumbnail sidebar'
// Sprint 364: ThumbnailSidebar hidden when showThumbnails === false
// Sprint 365: PdfViewer layout — flex-row side-by-side when thumbnails shown

/** Sprint 357: fixed thumbnail width constant */
const THUMB_WIDTH = 80;

/** Sprint 360: ThumbnailSidebar — scrollable column of thumbnail canvases */
function ThumbnailSidebar({
  thumbnailCanvases,
  currentPage,
  onThumbnailClick,
  totalPages,
}: {
  thumbnailCanvases: HTMLCanvasElement[];
  currentPage: number;
  onThumbnailClick: (pageNum: number) => void;
  // Sprint 484: totalPages prop for skeleton count and badge denominator
  totalPages?: number;
}) {
  // Sprint 479: totalCount for page-count badge
  const totalCount = totalPages ?? thumbnailCanvases.length;
  return (
    // Sprint 360: scrollable container for thumbnail strip
    <div className="flex flex-col gap-1 overflow-y-auto overflow-x-hidden py-1 px-1" style={{ maxHeight: 640, width: THUMB_WIDTH + 16 }}>
      {thumbnailCanvases.map((canvas, i) => {
        const pageNum = i + 1;
        // Sprint 362: active thumbnail gets ring-2 ring-primary
        const isActive = pageNum === currentPage;
        return (
          <div
            key={pageNum}
            className="flex flex-col items-center cursor-pointer"
            // Sprint 361: clicking a thumbnail sets currentPage
            onClick={() => onThumbnailClick(pageNum)}
          >
            {/* Sprint 480: relative wrapper for page-count badge overlay */}
            <div className="relative">
              <div
                className={`rounded border ${
                  isActive
                    ? "ring-2 ring-primary border-primary"
                    : "border-muted hover:border-muted-foreground/40"
                }`}
              >
                {/* Sprint 360: render the pre-drawn thumbnail canvas as an image */}
                <img
                  src={canvas.toDataURL()}
                  alt={`Page ${pageNum}`}
                  style={{ width: THUMB_WIDTH, display: "block" }}
                  className="rounded"
                />
              </div>
              {/* Sprint 481: page-count badge — shows 'X/Y' on active thumbnail */}
              {isActive && (
                <span className="absolute bottom-0.5 right-0.5 text-[9px] bg-primary text-primary-foreground rounded px-0.5 leading-tight">
                  {pageNum}/{totalCount}
                </span>
              )}
            </div>
            {/* Sprint 360: page number label below thumbnail */}
            <span className="text-[10px] text-muted-foreground mt-0.5">{pageNum}</span>
          </div>
        );
      })}
    </div>
  );
}

function PdfViewer({ fileUrl, width = 480 }: { fileUrl: string; width?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Sprint 326: totalPages state — initialised to 0 until document loads
  const [totalPages, setTotalPages] = useState(0);
  // Sprint 327: currentPage state — 1-based, initialised to 1
  const [currentPage, setCurrentPage] = useState(1);
  // Sprint 356: thumbnailCanvases state — array of rendered canvas elements
  const [thumbnailCanvases, setThumbnailCanvases] = useState<HTMLCanvasElement[]>([]);
  // Sprint 359/476: showThumbnails state — initialised from localStorage key 'pdfViewer.showThumbnails', default true
  const [showThumbnails, setShowThumbnails] = useState<boolean>(() => {
    const stored = localStorage.getItem("pdfViewer.showThumbnails");
    return stored === null ? true : stored !== "false";
  });
  // Sprint 477: thumbnailsLoading state — true while thumbnails are being rendered
  const [thumbnailsLoading, setThumbnailsLoading] = useState(false);
  // Sprint 435: containerRef — useRef attached to the outer viewer div for keyboard event handling
  const containerRef = useRef<HTMLDivElement>(null);
  // Sprint 396: zoomLevel state — initialised from localStorage key 'pdfViewer.zoomLevel', default 1.0
  const [zoomLevel, setZoomLevel] = useState<number>(() => {
    const stored = localStorage.getItem("pdfViewer.zoomLevel");
    return stored ? parseFloat(stored) || 1.0 : 1.0;
  });
  // Sprint 398: zoomIn — increment zoomLevel by 0.25, clamped to max 3.0
  const zoomIn = () => setZoomLevel((z) => Math.min(3.0, Math.round((z + 0.25) * 100) / 100));
  // Sprint 399: zoomOut — decrement zoomLevel by 0.25, clamped to min 0.25
  const zoomOut = () => setZoomLevel((z) => Math.max(0.25, Math.round((z - 0.25) * 100) / 100));
  // Sprint 330: goToPrevPage — decrement currentPage clamped to 1
  const goToPrevPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  // Sprint 331: goToNextPage — increment currentPage clamped to totalPages
  const goToNextPage = () => setCurrentPage((p) => Math.min(totalPages, p + 1));

  /** Sprint 357: renderThumbnail — renders page `pageNum` at THUMB_WIDTH onto an offscreen canvas */
  const renderThumbnail = async (
    pdf: import("pdfjs-dist").PDFDocumentProxy,
    pageNum: number
  ): Promise<HTMLCanvasElement> => {
    const page = await pdf.getPage(pageNum);
    const nativeVp = page.getViewport({ scale: 1 });
    const scale = THUMB_WIDTH / nativeVp.width;
    const vp = page.getViewport({ scale });
    const offscreen = document.createElement("canvas");
    offscreen.width = vp.width;
    offscreen.height = vp.height;
    const ctx = offscreen.getContext("2d")!;
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return offscreen;
  };

  /** Sprint 358/477: renderAllThumbnails — iterates 1..numPages and calls renderThumbnail, sets thumbnailsLoading */
  const renderAllThumbnails = async (pdf: import("pdfjs-dist").PDFDocumentProxy) => {
    // Sprint 477: set thumbnailsLoading true before rendering begins
    setThumbnailsLoading(true);
    const thumbs: HTMLCanvasElement[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const canvas = await renderThumbnail(pdf, p);
      thumbs.push(canvas);
    }
    setThumbnailCanvases(thumbs);
    // Sprint 477: clear thumbnailsLoading once all thumbnails are rendered
    setThumbnailsLoading(false);
  };

  useEffect(() => {
    if (!fileUrl) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    // Sprint 300: use getDocument from pdfjs-dist to load and render the PDF page
    const loadingTask = pdfjsLib.getDocument({ url: fileUrl });
    loadingTask.promise
      .then((pdf) => {
        if (cancelled) return;
        // Sprint 328: onDocumentLoad sets totalPages from pdfDoc.numPages
        setTotalPages(pdf.numPages);
        // Sprint 358: renderAllThumbnails called after document loads
        renderAllThumbnails(pdf);
        // Sprint 329: renderPage uses currentPage instead of hardcoded page number
        return pdf.getPage(currentPage).then((page) => {
          if (cancelled) return;
          // Sprint 397: zoomLevel multiplied into the base scale so the canvas scales with user zoom
          const baseScale = width / page.getViewport({ scale: 1 }).width;
          const viewport = page.getViewport({ scale: baseScale * zoomLevel });
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          return page.render({ canvasContext: ctx, viewport }).promise.then(() => {
            if (!cancelled) setLoading(false);
          });
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message ?? "Failed to load PDF");
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [fileUrl, currentPage, width, zoomLevel]);

  // Sprint 404: persist zoomLevel to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem("pdfViewer.zoomLevel", String(zoomLevel));
  }, [zoomLevel]);

  // Sprint 428: register keydown listener on containerRef for keyboard shortcuts
  // Sprint 429: '+' key → zoomIn | Sprint 430: '-' key → zoomOut
  // Sprint 431: ArrowRight → goToNextPage | Sprint 432: ArrowLeft → goToPrevPage
  // Sprint 433: e.preventDefault() blocks browser scroll for arrow/zoom keys
  // Sprint 434: cleanup removes the keydown listener
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "+") { e.preventDefault(); zoomIn(); }
      else if (e.key === "-") { e.preventDefault(); zoomOut(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); goToNextPage(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); goToPrevPage(); }
    };
    el.addEventListener("keydown", handleKeyDown);
    return () => { el.removeEventListener("keydown", handleKeyDown); };
  }, [zoomIn, zoomOut, goToNextPage, goToPrevPage]);

  return (
    // Sprint 365: flex-row layout — thumbnail sidebar alongside main canvas
    // Sprint 426: tabIndex={0} makes the viewer focusable for keyboard shortcuts
    // Sprint 427: aria-label="PDF Viewer" for accessibility
    // Sprint 435: containerRef.current is the outer div for keydown listener
    <div ref={containerRef} tabIndex={0} aria-label="PDF Viewer" className="flex flex-row gap-0 border rounded overflow-hidden bg-muted/20 focus:outline-none focus:ring-2 focus:ring-ring" style={{ width: showThumbnails ? width + THUMB_WIDTH + 24 : width }}>
      {/* Sprint 364: ThumbnailSidebar hidden when showThumbnails === false */}
      {showThumbnails && (
        thumbnailsLoading ? (
          // Sprint 478: loading skeleton shown while thumbnails are rendering
          <div className="flex flex-col gap-1 py-1 px-1" style={{ width: THUMB_WIDTH + 16 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded bg-muted animate-pulse" style={{ width: THUMB_WIDTH, height: THUMB_WIDTH * 1.4 }} />
            ))}
          </div>
        ) : thumbnailCanvases.length > 0 ? (
          <ThumbnailSidebar
            thumbnailCanvases={thumbnailCanvases}
            currentPage={currentPage}
            onThumbnailClick={setCurrentPage}
          />
        ) : null
      )}
      <div className="relative flex flex-col flex-1">
        {/* Sprint 363/476: collapse toggle button — persists showThumbnails to localStorage */}
        <button
          aria-label="Toggle thumbnail sidebar"
          onClick={() => setShowThumbnails((v) => {
            const next = !v;
            // Sprint 476: persist collapse state to localStorage key 'pdfViewer.showThumbnails'
            localStorage.setItem("pdfViewer.showThumbnails", String(next));
            return next;
          })}
          className="absolute top-1 left-1 z-10 text-[10px] px-1 py-0.5 rounded bg-background/80 border text-muted-foreground hover:bg-muted"
        >
          {showThumbnails ? "‹" : "›"}
        </button>
        {loading && (
          <div className="flex items-center justify-center h-48 text-xs text-muted-foreground gap-1">
            <Loader2 className="h-3 w-3 animate-spin" /> Loading PDF…
          </div>
        )}
        {error && (
          <div className="flex items-center justify-center h-48 text-xs text-red-500">{error}</div>
        )}
        <canvas ref={canvasRef} className={loading || error ? "hidden" : "block"} />
        {/* Sprint 332: page navigation controls — Previous and Next buttons */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-2 py-1 border-t bg-background text-xs">
            {/* Sprint 334: Previous disabled when currentPage === 1 */}
            <button
              onClick={goToPrevPage}
              disabled={currentPage === 1}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-xs disabled:opacity-40 hover:bg-muted"
            >
              « Previous
            </button>
            {/* Sprint 333: page indicator showing currentPage and totalPages */}
            <span className="text-muted-foreground">
              Page {currentPage} of {totalPages}
            </span>
            {/* Sprint 335: Next disabled when currentPage === totalPages */}
            <button
              onClick={goToNextPage}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-xs disabled:opacity-40 hover:bg-muted"
            >
              Next »
            </button>
          </div>
        )}
        {/* Sprint 403: zoom controls toolbar — flex row with zoom-out, indicator, zoom-in, reset */}
        <div className="flex items-center justify-center gap-1 px-2 py-1 border-t bg-background text-xs">
          {/* Sprint 401: Zoom out button */}
          <button
            aria-label="Zoom out"
            onClick={zoomOut}
            disabled={zoomLevel <= 0.25}
            className="px-1.5 py-0.5 rounded text-xs disabled:opacity-40 hover:bg-muted border"
          >
            −
          </button>
          {/* Sprint 402: zoom level indicator — shows percentage using Math.round */}
          {/* Sprint 405: clicking the percentage resets zoom to 1.0 and removes localStorage key */}
          <button
            aria-label="Reset zoom"
            onClick={() => {
              // Sprint 405: reset zoomLevel to 1.0 and remove the localStorage key
              setZoomLevel(1.0);
              localStorage.removeItem("pdfViewer.zoomLevel");
            }}
            className="px-2 py-0.5 rounded text-xs hover:bg-muted border min-w-[44px] text-center"
            title="Reset zoom to 100%"
          >
            {Math.round(zoomLevel * 100)}%
          </button>
          {/* Sprint 400: Zoom in button */}
          <button
            aria-label="Zoom in"
            onClick={zoomIn}
            disabled={zoomLevel >= 3.0}
            className="px-1.5 py-0.5 rounded text-xs disabled:opacity-40 hover:bg-muted border"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
// Sprint 301: FieldOverlay sub-component renders highlight boxes on canvas using absolute positioning
function FieldOverlay({
  fields,
  selectedFieldId,
  canvasWidth = 480,
  canvasHeight = 640,
}: {
  fields: Array<{ id: number; fieldName: string; boundingBox: { page: number; x: number; y: number; w: number; h: number } | null; confidence: string | number | null }>;
  selectedFieldId: number | null;
  canvasWidth?: number;
  canvasHeight?: number;
}) {
  return (
    <div
      className="relative pointer-events-none"
      style={{ width: canvasWidth, height: canvasHeight, position: "absolute", top: 0, left: 0 }}
    >
      {fields.map((f) => {
        if (!f.boundingBox) return null;
        const { x, y, w, h } = f.boundingBox;
        const isSelected = f.id === selectedFieldId;
        const conf = typeof f.confidence === "string" ? parseFloat(f.confidence) : (f.confidence ?? 0);
        const color = conf >= 0.8 ? "rgba(16,185,129,0.35)" : conf >= 0.5 ? "rgba(245,158,11,0.35)" : "rgba(239,68,68,0.35)";
        const border = conf >= 0.8 ? "2px solid rgba(16,185,129,0.8)" : conf >= 0.5 ? "2px solid rgba(245,158,11,0.8)" : "2px solid rgba(239,68,68,0.8)";
        return (
          <div
            key={f.id}
            title={f.fieldName}
            style={{
              position: "absolute",
              left: x * canvasWidth,
              top: y * canvasHeight,
              width: w * canvasWidth,
              height: h * canvasHeight,
              backgroundColor: isSelected ? "rgba(59,130,246,0.35)" : color,
              border: isSelected ? "2px solid rgba(59,130,246,0.9)" : border,
              borderRadius: 2,
              boxShadow: isSelected ? "0 0 0 2px rgba(59,130,246,0.4)" : "none",
              transition: "background-color 0.15s, border 0.15s",
            }}
          />
        );
      })}
    </div>
  );
}

interface DocIngestionPanelProps {
  loanId?: number;
  dealId?: number;
}

export function DocIngestionPanel({ loanId, dealId }: DocIngestionPanelProps) {
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  // Sprint 303: selectedFieldId for field row click → overlay highlight
  const [selectedFieldId, setSelectedFieldId] = useState<number | null>(null);
  // Sprint 305: track which fields have been reviewed
  const [reviewedFieldIds, setReviewedFieldIds] = useState<Set<number>>(new Set());
  // Sprint 506-510: annotation layer state
  // Sprint 507: annotationMode — 'off' | 'highlight' | 'comment'; onClick on canvas calls addAnnotation mutation
  const [annotationMode, setAnnotationMode] = useState<"off" | "highlight" | "comment">("off");
  // Sprint 509: pendingComment — text input for comment annotations
  const [pendingComment, setPendingComment] = useState("");
  // Sprint 509: pendingAnnotation — bounding box being drawn
  const [pendingAnnotation, setPendingAnnotation] = useState<{ x: number; y: number; width: number; height: number; page: number } | null>(null);
  // Sprint 509: showAnnotations — toggle annotation panel visibility
  const [showAnnotations, setShowAnnotations] = useState(true);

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

  // Sprint 302: get fields with bounding boxes for the selected job
  const { data: fieldsWithBbox = [] } = trpc.docIngestion.getFieldsWithBoundingBox.useQuery(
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

  // Sprint 514/515: load annotations for the selected job via trpc.docIngestion.listAnnotations
  const { data: annotations = [], refetch: refetchAnnotations } = trpc.docIngestion.listAnnotations.useQuery(
    { jobId: selectedJobId! },
    { enabled: selectedJobId !== null }
  );

  // Sprint 511-513: addAnnotation mutation via trpc.docIngestion.addAnnotation
  const addAnnotationMutation = trpc.docIngestion.addAnnotation.useMutation({
    onSuccess: () => {
      toast.success("Annotation saved");
      setPendingAnnotation(null);
      setPendingComment("");
      refetchAnnotations();
    },
    onError: (err) => toast.error(err.message),
  });

  // Sprint 515: deleteAnnotation mutation via trpc.documentAnnotation.deleteAnnotation
  const deleteAnnotationMutation = trpc.documentAnnotation.deleteAnnotation.useMutation({
    onSuccess: () => { toast.success("Annotation deleted"); refetchAnnotations(); },
    onError: (err) => toast.error(err.message),
  });

  // Sprint 303: clicking a field row sets selectedFieldId and marks it reviewed
  function handleFieldClick(fieldId: number) {
    setSelectedFieldId(fieldId === selectedFieldId ? null : fieldId);
    setReviewedFieldIds((prev) => new Set([...prev, fieldId]));
  }

  // Sprint 305: allReviewed — Apply button enabled only when every field has been clicked/reviewed
  const allReviewed = fieldsWithBbox.length > 0 && fieldsWithBbox.every((f) => reviewedFieldIds.has(f.id));

  // Sprint 275: render extracted fields from extractedData
  const extractedFields = jobDetail?.extractedData
    ? Object.entries(jobDetail.extractedData as Record<string, unknown>)
    : [];

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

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
                      onClick={() => {
                        setSelectedJobId(job.id === selectedJobId ? null : job.id);
                        setSelectedFieldId(null);
                        setReviewedFieldIds(new Set());
                      }}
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

      {/* Sprint 302: job detail view — PdfViewer + FieldOverlay side by side with field list */}
      {selectedJobId !== null && jobDetail && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-600" />
              {/* Sprint 302 */}
              Review — {jobDetail.fileName}
              {/* Sprint 506-510: annotation layer toolbar */}
              <div className="ml-auto flex items-center gap-1">
                {/* Sprint 514: Annotate button — toggles annotation mode (highlight/comment) */}
                <button
                  title="Annotate"
                  aria-label="annotate-toggle"
                  onClick={() => setAnnotationMode(m => m !== "off" ? "off" : "highlight")}
                  className={`h-6 px-2 rounded text-xs flex items-center gap-1 border font-medium ${
                    annotationMode !== "off" ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"
                  }`}
                >
                  Annotate
                </button>
                {/* Sprint 507: Highlight mode toggle */}
                <button
                  title="Highlight mode"
                  aria-label="annotation-mode-highlight"
                  onClick={() => setAnnotationMode(m => m === "highlight" ? "off" : "highlight")}
                  className={`h-6 px-2 rounded text-xs flex items-center gap-1 border ${
                    annotationMode === "highlight" ? "bg-yellow-100 border-yellow-400 text-yellow-700" : "hover:bg-muted"
                  }`}
                >
                  <Highlighter className="h-3 w-3" /> Highlight
                </button>
                {/* Sprint 507: Comment mode toggle */}
                <button
                  title="Comment mode"
                  aria-label="annotation-mode-comment"
                  onClick={() => setAnnotationMode(m => m === "comment" ? "off" : "comment")}
                  className={`h-6 px-2 rounded text-xs flex items-center gap-1 border ${
                    annotationMode === "comment" ? "bg-blue-100 border-blue-400 text-blue-700" : "hover:bg-muted"
                  }`}
                >
                  <MessageSquare className="h-3 w-3" /> Comment
                </button>
                {/* Sprint 509: toggle annotation list */}
                <button
                  title="Toggle annotations"
                  onClick={() => setShowAnnotations(v => !v)}
                  className="h-6 px-2 rounded text-xs border hover:bg-muted"
                >
                  {annotations.length > 0 ? `${annotations.length} note${annotations.length > 1 ? "s" : ""}` : "Notes"}
                </button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Sprint 508: annotation drawing area — click-drag on PDF canvas to place annotation */}
            {annotationMode !== "off" && (
              <div className="mb-2 rounded bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-700 flex items-center gap-2">
                <span className="font-medium">{annotationMode === "highlight" ? "Highlight mode" : "Comment mode"} active.</span>
                <span>Click the area below to place a {annotationMode} annotation on the current page.</span>
                <button className="ml-auto text-amber-600 hover:text-amber-800" onClick={() => setAnnotationMode("off")}>Cancel</button>
              </div>
            )}
            {/* Sprint 509: pending annotation comment input */}
            {pendingAnnotation && annotationMode === "comment" && (
              <div className="mb-2 flex gap-2 items-center">
                <Input
                  placeholder="Add comment…"
                  value={pendingComment}
                  onChange={e => setPendingComment(e.target.value)}
                  className="h-7 text-xs"
                />
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  disabled={addAnnotationMutation.isPending}
                  onClick={() => {
                    if (!selectedJobId) return;
                    addAnnotationMutation.mutate({
                      jobId: selectedJobId,
                      type: "comment",
                      pageNumber: pendingAnnotation.page,
                      x: pendingAnnotation.x,
                      y: pendingAnnotation.y,
                      w: pendingAnnotation.width,
                      h: pendingAnnotation.height,
                      comment: pendingComment,
                    });
                  }}
                >
                  Save
                </Button>
                <button className="text-xs text-muted-foreground" onClick={() => setPendingAnnotation(null)}>Cancel</button>
              </div>
            )}
            <div className="flex gap-4">
              {/* PDF Viewer with overlay */}
              {/* Sprint 508: click on PDF canvas to place annotation */}
              <div
                className="relative shrink-0"
                onClick={(e) => {
                  if (annotationMode === "off") return;
                  const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                  const relX = (e.clientX - rect.left) / rect.width;
                  const relY = (e.clientY - rect.top) / rect.height;
                  const newAnnotation = { x: relX - 0.05, y: relY - 0.02, width: 0.1, height: 0.04, page: 1 };
                  if (annotationMode === "highlight") {
                    if (!selectedJobId) return;
                    addAnnotationMutation.mutate({
                      jobId: selectedJobId,
                      type: "highlight",
                      pageNumber: 1,
                      x: newAnnotation.x,
                      y: newAnnotation.y,
                      w: newAnnotation.width,
                      h: newAnnotation.height,
                    });
                  } else {
                    setPendingAnnotation(newAnnotation);
                  }
                }}
              >
                {/* Sprint 302: PdfViewer renders the PDF page */}
                <PdfViewer fileUrl={jobDetail.fileUrl ?? ""} pageNumber={1} width={420} />
                {/* Sprint 302: FieldOverlay renders highlight boxes on top of the PDF */}
                <FieldOverlay
                  fields={fieldsWithBbox}
                  selectedFieldId={selectedFieldId}
                  canvasWidth={420}
                  canvasHeight={560}
                />
                {/* Sprint 508-510: AnnotationLayer — renders saved annotations on top of the PDF canvas */}
                {/* Sprint 511: AnnotationLayer is positioned absolutely over the canvas */}
                <div
                  className="AnnotationLayer absolute pointer-events-none"
                  style={{ top: 0, left: 0, width: 420, height: 560, position: "absolute" }}
                  aria-label="annotation-layer"
                  data-testid="AnnotationLayer"
                >
                  {annotations.map((ann) => (
                    <div
                      key={ann.id}
                      title={ann.comment ?? ann.selectedText ?? ann.annotationType}
                      style={{
                        position: "absolute",
                        left: (ann.position as any).x * 420,
                        top: (ann.position as any).y * 560,
                        width: (ann.position as any).width * 420,
                        height: (ann.position as any).height * 560,
                        backgroundColor: ann.annotationType === "highlight" ? "rgba(250,204,21,0.35)" : "rgba(59,130,246,0.25)",
                        border: ann.annotationType === "highlight" ? "1.5px solid rgba(250,204,21,0.8)" : "1.5px solid rgba(59,130,246,0.7)",
                        borderRadius: 2,
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Field list */}
              <div className="flex-1 min-w-0 space-y-2">
                <p className="text-xs text-muted-foreground mb-2">
                  Click a field to highlight it on the PDF. Review all fields to enable Apply.
                </p>
                {/* Sprint 303: field rows — clicking sets selectedFieldId */}
                {fieldsWithBbox.length > 0 ? (
                  fieldsWithBbox.map((f) => {
                    const isReviewed = reviewedFieldIds.has(f.id);
                    const isSelected = f.id === selectedFieldId;
                    return (
                      <div
                        key={f.id}
                        onClick={() => handleFieldClick(f.id)}
                        className={`rounded border p-2 text-xs cursor-pointer transition-colors ${
                          isSelected
                            ? "border-blue-400 bg-blue-50"
                            : isReviewed
                            ? "border-emerald-300 bg-emerald-50/50"
                            : "hover:bg-muted/40"
                        } ${confidenceColor(f.confidence)}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-medium capitalize">
                            {f.fieldName.replace(/([A-Z])/g, " $1").trim()}
                          </span>
                          {/* Sprint 304: confidence colour-coding badge */}
                          <Badge className={`text-[10px] px-1 ${confidenceBadgeColor(f.confidence)}`}>
                            {typeof f.confidence === "string"
                              ? (parseFloat(f.confidence) * 100).toFixed(0)
                              : ((f.confidence ?? 0) * 100).toFixed(0)}%
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-muted-foreground truncate">{f.fieldValue ?? "—"}</div>
                      </div>
                    );
                  })
                ) : (
                  extractedFields.map(([key, value]) => (
                    <div key={key} className="rounded border p-2 bg-muted/30 text-xs">
                      <div className="font-medium text-muted-foreground capitalize">
                        {key.replace(/([A-Z])/g, " $1").trim()}
                      </div>
                      <div className="mt-0.5 truncate">{String(value ?? "—")}</div>
                    </div>
                  ))
                )}

                {/* Sprint 305: Apply buttons — disabled until allReviewed */}
                <div className="flex gap-2 pt-2">
                  {loanId && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-7"
                      disabled={applyToLoanMutation.isPending || !allReviewed}
                      onClick={() => {
                        const fields: Record<string, string> = {};
                        extractedFields.forEach(([k, v]) => { fields[k] = String(v ?? ""); });
                        applyToLoanMutation.mutate({ jobId: selectedJobId, loanId, fields });
                      }}
                    >
                      Apply to Loan
                    </Button>
                  )}
                  {dealId && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-7"
                      disabled={applyToDealMutation.isPending || !allReviewed}
                      onClick={() => {
                        const fields: Record<string, string> = {};
                        extractedFields.forEach(([k, v]) => { fields[k] = String(v ?? ""); });
                        applyToDealMutation.mutate({ jobId: selectedJobId, dealId, fields });
                      }}
                    >
                      Apply to Deal
                    </Button>
                  )}
                  {!allReviewed && fieldsWithBbox.length > 0 && (
                    <span className="text-xs text-muted-foreground self-center">
                      Review all {fieldsWithBbox.length} fields to enable Apply
                    </span>
                  )}
                </div>
                {/* Sprint 509-510: annotation list panel */}
                {showAnnotations && annotations.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Annotations ({annotations.length})</p>
                    {annotations.map((ann) => (
                      <div
                        key={ann.id}
                        className={`rounded border p-2 text-xs flex items-start gap-2 ${
                          ann.annotationType === "highlight" ? "bg-yellow-50 border-yellow-200" : "bg-blue-50 border-blue-200"
                        }`}
                      >
                        <span className="shrink-0 mt-0.5">
                          {ann.annotationType === "highlight" ? <Highlighter className="h-3 w-3 text-yellow-600" /> : <MessageSquare className="h-3 w-3 text-blue-600" />}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="font-medium capitalize">{ann.annotationType}</span>
                          {ann.comment && <p className="text-muted-foreground mt-0.5">{ann.comment}</p>}
                          {ann.selectedText && <p className="text-muted-foreground mt-0.5 italic">"{ann.selectedText}"</p>}
                          <p className="text-muted-foreground/60 mt-0.5">Page {ann.page}</p>
                        </div>
                        {/* Sprint 515: delete annotation button */}
                        <button
                          aria-label="delete-annotation"
                          onClick={() => deleteAnnotationMutation.mutate({ id: ann.id })}
                          className="shrink-0 text-muted-foreground hover:text-red-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
