/**
 * Batch 35: Borrower document upload REST endpoint
 * Accepts multipart/form-data so the browser XHR can fire real upload.onprogress events.
 * POST /api/borrower/upload-doc
 *   Form fields: token (string), documentType (string), documentName (string)
 *   File field:  file (single file, max 16 MB)
 *
 * Batch 36: Added express-rate-limit — 10 uploads per 10-minute window per borrower token.
 * The limiter runs AFTER multer so req.body.token is available for per-token keying.
 */
import type { Express, Request, Response, NextFunction } from "express";
import multer from "multer";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { validateBorrowerToken } from "./borrower.db";
import { getDb } from "./db";
import { borrowerSubmittedDocs } from "../../drizzle/schema";
import { storagePut } from "./storage";
import { notifyOwner } from "./_core/notification";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_FILE_SIZE = 16 * 1024 * 1024; // 16 MB

// Store files in memory (buffer) — we immediately stream to S3
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error(`File type "${file.mimetype}" is not allowed. Please upload a PDF, JPEG, PNG, or WebP file.`));
    }
  },
});

// Batch 36: per-token rate limiter — 10 uploads per 10-minute window per borrower token.
// Mounted AFTER multer so req.body.token is already parsed from the multipart form.
// Falls back to req.ip when the token field is absent (e.g. pre-auth probes).
const uploadRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10,                   // max 10 uploads per window
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    // Prefer the borrower token for per-session keying;
    // fall back to the IP-based key (using ipKeyGenerator for IPv6 safety)
    const token = req.body?.token as string | undefined;
    return token ?? ipKeyGenerator(req);
  },
  handler: (_req: Request, res: Response) => {
    res.status(429).json({ error: "Too many uploads. Please wait 10 minutes before trying again." });
  },
});

function randomSuffix() {
  return Math.random().toString(36).slice(2, 10);
}

export function registerBorrowerUploadRoute(app: Express) {
  app.post(
    "/api/borrower/upload-doc",
    // 1. Parse multipart first so req.body.token is available for rate-limit keying
    upload.single("file"),
    // 2. Apply per-token rate limit after body is parsed
    uploadRateLimiter as (req: Request, res: Response, next: NextFunction) => void,
    async (req: Request, res: Response) => {
      try {
        const { token, documentType, documentName } = req.body as {
          token?: string;
          documentType?: string;
          documentName?: string;
        };

        if (!token || !documentType || !documentName) {
          return res.status(400).json({ error: "Missing required fields: token, documentType, documentName" });
        }
        if (!req.file) {
          return res.status(400).json({ error: "No file attached." });
        }

        // Validate borrower session
        const session = await validateBorrowerToken(token);
        if (!session) {
          return res.status(401).json({ error: "Session expired. Please log in again." });
        }

        const db = await getDb();
        if (!db) {
          return res.status(503).json({ error: "Database unavailable. Please try again." });
        }

        const { originalname, mimetype, buffer, size } = req.file;
        const fileKey = `borrower-submitted/${session.tenantId}/${session.loanId}/${randomSuffix()}-${originalname}`;
        const { url: fileUrl } = await storagePut(fileKey, buffer, mimetype);

        await db.insert(borrowerSubmittedDocs).values({
          loanId: session.loanId,
          tenantId: session.tenantId,
          documentType,
          documentName: documentName.trim() || originalname,
          fileUrl,
          fileKey,
          fileName: originalname,
          fileMimeType: mimetype,
          fileSize: size,
          status: "submitted",
        });

        // Non-critical: notify owner
        notifyOwner({
          title: "Borrower Submitted a Document",
          content: `A borrower has proactively submitted "${documentName}" (${documentType}) for loan #${session.loanId}. Please review it in the Borrower Portal tab.`,
        }).catch(() => {/* non-critical */});

        return res.status(200).json({ success: true, fileUrl });
      } catch (err: any) {
        console.error("[BorrowerUpload] Error:", err?.message ?? err);
        // Multer size limit error
        if (err?.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ error: "File too large (max 16 MB)." });
        }
        return res.status(500).json({ error: err?.message ?? "Upload failed. Please try again." });
      }
    }
  );
}
