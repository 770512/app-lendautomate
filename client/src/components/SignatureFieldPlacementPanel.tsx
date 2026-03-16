/**
 * SignatureFieldPlacementPanel
 *
 * Renders PDF documents using PDF.js and lets the sender drag-and-drop
 * signature field blocks onto the page. Each block is tied to a specific
 * signer. When the user clicks "Save fields", the positions are persisted
 * via the `nativeEsign.addSignatureField` tRPC mutation.
 *
 * Props:
 *  - envelopeId   — the native envelope id
 *  - documentUrl  — S3 URL of the primary PDF to display (legacy single-doc support)
 *  - documents    — array of {name, url, key} for multi-document tab switcher
 *  - signers      — list of signers (id, name, role) for field assignment
 *  - existingFields — already-saved fields (from listSignatureFields)
 *  - onSaved      — callback after fields are saved
 */
import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type MouseEvent,
  type DragEvent,
} from "react";
import * as pdfjsLib from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  PenLine,
  Trash2,
  Save,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

// Configure PDF.js worker (use CDN to avoid bundling the worker)
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

// ─── Types ────────────────────────────────────────────────────────────────────

interface Signer {
  id: number;
  name: string;
  role: string;
}

interface PlacedField {
  localId: string; // temporary id for UI
  signerId: number;
  signerName: string;
  fieldType: "signature" | "initials" | "date";
  pageNumber: number;
  xPct: number; // 0–100 percentage of page width
  yPct: number; // 0–100 percentage of page height
  widthPct: number;
  heightPct: number;
}

interface ExistingField {
  id: number;
  signerId: number;
  fieldType: string;
  pageNumber: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

interface Document {
  name: string;
  url: string;
  key: string;
}

interface Props {
  envelopeId: number;
  documentUrl?: string; // legacy single-doc prop (still supported)
  documents?: Document[]; // multi-document list
  signers: Signer[];
  existingFields?: ExistingField[];
  onSaved?: () => void;
}

// Palette of distinct colors per signer (up to 8)
const SIGNER_COLORS = [
  "bg-blue-100 border-blue-400 text-blue-800",
  "bg-emerald-100 border-emerald-400 text-emerald-800",
  "bg-violet-100 border-violet-400 text-violet-800",
  "bg-amber-100 border-amber-400 text-amber-800",
  "bg-rose-100 border-rose-400 text-rose-800",
  "bg-cyan-100 border-cyan-400 text-cyan-800",
  "bg-orange-100 border-orange-400 text-orange-800",
  "bg-pink-100 border-pink-400 text-pink-800",
];

const FIELD_DEFAULT_WIDTH_PCT = 18;
const FIELD_DEFAULT_HEIGHT_PCT = 5;

// ─── Component ────────────────────────────────────────────────────────────────

export default function SignatureFieldPlacementPanel({
  envelopeId,
  documentUrl,
  documents,
  signers,
  existingFields = [],
  onSaved,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Multi-document support: build a docs list from either `documents` prop or legacy `documentUrl`
  const docList: Document[] = documents && documents.length > 0
    ? documents
    : documentUrl
    ? [{ name: "Document", url: documentUrl, key: documentUrl }]
    : [];

  const [activeDocIndex, setActiveDocIndex] = useState(0);
  const activeDocUrl = docList[activeDocIndex]?.url ?? "";

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [pageWidth, setPageWidth] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const [loading, setLoading] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);

  // Placed fields (local state, not yet saved)
  const [fields, setFields] = useState<PlacedField[]>(() =>
    existingFields.map((f) => ({
      localId: `existing-${f.id}`,
      signerId: f.signerId,
      signerName: signers.find((s) => s.id === f.signerId)?.name ?? "Unknown",
      fieldType: f.fieldType as PlacedField["fieldType"],
      pageNumber: f.pageNumber,
      xPct: f.xPct,
      yPct: f.yPct,
      widthPct: f.widthPct,
      heightPct: f.heightPct,
    }))
  );

  // Currently selected signer + field type for placement
  const [selectedSignerId, setSelectedSignerId] = useState<number>(
    signers[0]?.id ?? 0
  );
  const [selectedFieldType, setSelectedFieldType] =
    useState<PlacedField["fieldType"]>("signature");

  // Drag state for moving existing fields
  const draggingRef = useRef<{
    localId: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const addSignatureField = trpc.nativeEsign.addSignatureField.useMutation();
  const removeSignatureField = trpc.nativeEsign.removeSignatureField.useMutation();

  // ─── Load PDF ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeDocUrl) return;
    setLoading(true);
    setRenderError(null);
    setPdfDoc(null);
    setCurrentPage(1);

    pdfjsLib
      .getDocument({ url: activeDocUrl, withCredentials: false })
      .promise.then((doc) => {
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setLoading(false);
      })
      .catch((err) => {
        console.error("[PDF.js] Load error:", err);
        setRenderError("Could not load the PDF. The URL may have expired.");
        setLoading(false);
      });
  }, [activeDocUrl]);

  // ─── Render page ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let cancelled = false;
    pdfDoc.getPage(currentPage).then((page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      setPageWidth(viewport.width);
      setPageHeight(viewport.height);

      page.render({ canvasContext: ctx, viewport }).promise.catch(console.error);
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, scale]);

  // ─── Click on canvas to place a new field ─────────────────────────────────
  const handleCanvasClick = useCallback(
    (e: MouseEvent<HTMLCanvasElement>) => {
      if (!canvasRef.current || pageWidth === 0 || pageHeight === 0) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const xPct = (x / pageWidth) * 100;
      const yPct = (y / pageHeight) * 100;

      const signer = signers.find((s) => s.id === selectedSignerId);
      if (!signer) return;

      setFields((prev) => [
        ...prev,
        {
          localId: crypto.randomUUID(),
          signerId: signer.id,
          signerName: signer.name,
          fieldType: selectedFieldType,
          pageNumber: currentPage,
          xPct: Math.min(xPct, 100 - FIELD_DEFAULT_WIDTH_PCT),
          yPct: Math.min(yPct, 100 - FIELD_DEFAULT_HEIGHT_PCT),
          widthPct: FIELD_DEFAULT_WIDTH_PCT,
          heightPct: FIELD_DEFAULT_HEIGHT_PCT,
        },
      ]);
    },
    [pageWidth, pageHeight, selectedSignerId, selectedFieldType, signers, currentPage]
  );

  // ─── Drag existing field ───────────────────────────────────────────────────
  const handleFieldMouseDown = useCallback(
    (e: MouseEvent<HTMLDivElement>, localId: string) => {
      e.stopPropagation();
      if (!canvasRef.current) return;
      const field = fields.find((f) => f.localId === localId);
      if (!field) return;
      draggingRef.current = {
        localId,
        startX: e.clientX,
        startY: e.clientY,
        origXPct: field.xPct,
        origYPct: field.yPct,
      };
    },
    [fields]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!draggingRef.current || pageWidth === 0 || pageHeight === 0) return;
      const { localId, startX, startY, origXPct, origYPct } = draggingRef.current;
      const dx = ((e.clientX - startX) / pageWidth) * 100;
      const dy = ((e.clientY - startY) / pageHeight) * 100;

      setFields((prev) =>
        prev.map((f) =>
          f.localId === localId
            ? {
                ...f,
                xPct: Math.max(0, Math.min(100 - f.widthPct, origXPct + dx)),
                yPct: Math.max(0, Math.min(100 - f.heightPct, origYPct + dy)),
              }
            : f
        )
      );
    },
    [pageWidth, pageHeight]
  );

  const handleMouseUp = useCallback(() => {
    draggingRef.current = null;
  }, []);

  // ─── Remove field ──────────────────────────────────────────────────────────
  const removeField = useCallback(
    async (localId: string) => {
      // If it's an existing field (starts with "existing-"), call the API
      if (localId.startsWith("existing-")) {
        const dbId = parseInt(localId.replace("existing-", ""), 10);
        try {
          await removeSignatureField.mutateAsync({ id: dbId });
        } catch {
          toast.error("Failed to remove field.");
          return;
        }
      }
      setFields((prev) => prev.filter((f) => f.localId !== localId));
    },
    [removeSignatureField]
  );

  // ─── Save all fields ───────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      // Only save new fields (not pre-existing ones)
      const newFields = fields.filter((f) => !f.localId.startsWith("existing-"));
      for (const field of newFields) {
        await addSignatureField.mutateAsync({
          envelopeId,
          signerId: field.signerId,
          fieldType: field.fieldType,
          pageNumber: field.pageNumber,
          xPct: field.xPct,
          yPct: field.yPct,
          widthPct: field.widthPct,
          heightPct: field.heightPct,
        });
      }
      toast.success(`${newFields.length} field(s) saved.`);
      onSaved?.();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to save fields.");
    } finally {
      setSaving(false);
    }
  }, [fields, envelopeId, addSignatureField, onSaved]);

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const signerColorClass = (signerId: number) => {
    const idx = signers.findIndex((s) => s.id === signerId);
    return SIGNER_COLORS[idx % SIGNER_COLORS.length] ?? SIGNER_COLORS[0];
  };

  const currentPageFields = fields.filter((f) => f.pageNumber === currentPage);
  const newFieldCount = fields.filter((f) => !f.localId.startsWith("existing-")).length;

  // ─── Render ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Document tab switcher */}
      {docList.length > 1 && (
        <div className="flex gap-1 flex-wrap border-b border-border pb-2">
          {docList.map((doc, idx) => (
            <button
              key={doc.key}
              onClick={() => { setActiveDocIndex(idx); setCurrentPage(1); }}
              className={`px-3 py-1 rounded-t text-xs font-medium border transition-colors ${
                activeDocIndex === idx
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/40 border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {idx + 1}. {doc.name.length > 24 ? doc.name.slice(0, 22) + "…" : doc.name}
            </button>
          ))}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-muted/40 border border-border">
        {/* Signer selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Signer:</span>
          <div className="flex gap-1 flex-wrap">
            {signers.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setSelectedSignerId(s.id)}
                className={`px-2 py-0.5 rounded-full text-xs font-medium border transition-all ${
                  selectedSignerId === s.id
                    ? SIGNER_COLORS[idx % SIGNER_COLORS.length]
                    : "bg-background border-border text-muted-foreground"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <div className="h-4 w-px bg-border" />

        {/* Field type selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Field:</span>
          {(["signature", "initials", "date"] as const).map((ft) => (
            <button
              key={ft}
              onClick={() => setSelectedFieldType(ft)}
              className={`px-2 py-0.5 rounded text-xs font-medium border capitalize transition-all ${
                selectedFieldType === ft
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background border-border text-muted-foreground"
              }`}
            >
              {ft}
            </button>
          ))}
        </div>

        <div className="h-4 w-px bg-border" />

        {/* Zoom controls */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setScale((s) => Math.max(0.5, s - 0.2))}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </Button>
          <span className="text-xs text-muted-foreground w-10 text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setScale((s) => Math.min(3, s + 0.2))}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="flex-1" />

        {/* Save button */}
        <Button
          size="sm"
          onClick={handleSave}
          disabled={saving || newFieldCount === 0}
          className="gap-1.5 h-8"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          Save {newFieldCount > 0 ? `(${newFieldCount})` : ""} fields
        </Button>
      </div>

      {/* Instruction hint */}
      <p className="text-xs text-muted-foreground">
        Click anywhere on the PDF to place a <strong>{selectedFieldType}</strong> field for{" "}
        <strong>{signers.find((s) => s.id === selectedSignerId)?.name}</strong>. Drag placed
        fields to reposition them.
      </p>

      {/* PDF viewer + overlay */}
      <div className="border border-border rounded-lg overflow-auto bg-muted/20">
        {loading && (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {renderError && (
          <div className="flex items-center justify-center h-32 text-sm text-destructive">
            {renderError}
          </div>
        )}
        {!loading && !renderError && (
          <div
            ref={containerRef}
            className="relative inline-block select-none"
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {/* PDF canvas */}
            <canvas
              ref={canvasRef}
              className="block cursor-crosshair"
              onClick={handleCanvasClick}
            />

            {/* Placed field overlays */}
            {currentPageFields.map((field) => {
              const colorClass = signerColorClass(field.signerId);
              return (
                <div
                  key={field.localId}
                  className={`absolute border-2 rounded flex items-center justify-between px-1 cursor-move text-xs font-medium ${colorClass}`}
                  style={{
                    left: `${field.xPct}%`,
                    top: `${field.yPct}%`,
                    width: `${field.widthPct}%`,
                    height: `${field.heightPct}%`,
                  }}
                  onMouseDown={(e) => handleFieldMouseDown(e, field.localId)}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-0.5 min-w-0">
                    <PenLine className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate text-[10px]">
                      {field.signerName} · {field.fieldType}
                    </span>
                  </div>
                  <button
                    className="shrink-0 ml-1 opacity-60 hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeField(field.localId);
                    }}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Page navigation */}
      {numPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="h-8 gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {currentPage} of {numPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            disabled={currentPage === numPages}
            className="h-8 gap-1"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      {/* Field summary */}
      {fields.length > 0 && (
        <div className="text-xs text-muted-foreground">
          {fields.length} field(s) placed across {numPages} page(s).
        </div>
      )}
    </div>
  );
}
