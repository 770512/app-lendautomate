/**
 * helpPreferences router
 * Persists the user's pinned help section list (and order) to the users.pinnedHelpSections column.
 * This allows the Pinned tab to survive across devices and browsers.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import PDFDocument from "pdfkit";

export const helpPreferencesRouter = router({
  /** Load the user's pinned sections from the database. Returns an ordered array of pin keys. */
  getPinnedSections: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return [];

    const [user] = await db
      .select({ pinnedHelpSections: users.pinnedHelpSections })
      .from(users)
      .where(eq(users.id, ctx.user.id))
      .limit(1);

    if (!user?.pinnedHelpSections) return [];

    try {
      const parsed = JSON.parse(user.pinnedHelpSections);
      if (Array.isArray(parsed)) return parsed as string[];
      return [];
    } catch {
      return [];
    }
  }),

  /** Save the user's full pinned sections array (order preserved). */
  savePinnedSections: protectedProcedure
    .input(
      z.object({
        pinnedSections: z.array(z.string()).max(100),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { ok: false };

      await db
        .update(users)
        .set({ pinnedHelpSections: JSON.stringify(input.pinnedSections) })
        .where(eq(users.id, ctx.user.id));
      return { ok: true };
    }),

  /**
   * Generate a PDF of the user's pinned sections.
   * Accepts an array of { route, pageTitle, sectionTitle, content } objects
   * (resolved on the client from HELP_CONTENT) and returns a base64-encoded PDF.
   */
  exportPinnedSectionsPdf: protectedProcedure
    .input(
      z.object({
        sections: z.array(
          z.object({
            route: z.string(),
            pageTitle: z.string(),
            sectionTitle: z.string(),
            content: z.string(),
          })
        ).max(100),
        userName: z.string().optional(),
        firmName: z.string().optional(),
        logoUrl: z.string().url().optional(),
      })
    )
    .mutation(async ({ input }) => {
      // Fetch logo bytes if a URL is provided
      let logoBuffer: Buffer | null = null;
      if (input.logoUrl) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);
          const resp = await fetch(input.logoUrl, { signal: controller.signal });
          clearTimeout(timeoutId);
          if (resp.ok) {
            const arrayBuf = await resp.arrayBuffer();
            logoBuffer = Buffer.from(arrayBuf);
          }
        } catch {
          // Logo fetch failed — continue without it
        }
      }

      return new Promise<{ base64: string }>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50, size: "A4" });
        const chunks: Buffer[] = [];
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", () => {
          const pdfBuffer = Buffer.concat(chunks);
          resolve({ base64: pdfBuffer.toString("base64") });
        });
        doc.on("error", reject);

        // ── Branded header ────────────────────────────────────────────────────
        // Logo image (top-left, max 120×40) + firm name + accent rule
        const headerY = 50;
        let headerEndY = headerY;

        if (logoBuffer) {
          try {
            doc.image(logoBuffer, 50, headerY, { fit: [120, 40], align: "left" });
            headerEndY = headerY + 44;
          } catch {
            // Unsupported image format — fall back to text only
          }
        }

        if (input.firmName) {
          const firmY = logoBuffer ? headerEndY : headerY;
          doc
            .fontSize(10)
            .fillColor("#64748b")
            .text(input.firmName, 50, firmY, { align: "left" });
          headerEndY = doc.y + 4;
          doc
            .moveTo(50, headerEndY)
            .lineTo(doc.page.width - 50, headerEndY)
            .strokeColor("#1d4ed8")
            .lineWidth(1.5)
            .stroke();
          doc.moveDown(1);
        } else if (logoBuffer) {
          // Logo only — draw accent rule below it
          doc
            .moveTo(50, headerEndY)
            .lineTo(doc.page.width - 50, headerEndY)
            .strokeColor("#1d4ed8")
            .lineWidth(1.5)
            .stroke();
          doc.moveDown(1);
        }

        // ── Cover title ───────────────────────────────────────────────────────
        doc
          .fontSize(22)
          .fillColor("#1e293b")
          .text("Pinned Help Sections", { align: "center" });
        doc.moveDown(0.3);
        const dateLine = `Generated on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}${input.userName ? ` · ${input.userName}` : ""}`;
        doc
          .fontSize(10)
          .fillColor("#64748b")
          .text(dateLine, { align: "center" });
        doc.moveDown(1.5);

        // ── Group sections by page ────────────────────────────────────────────
        const byPage = new Map<string, typeof input.sections>();
        for (const s of input.sections) {
          const key = s.pageTitle || s.route;
          if (!byPage.has(key)) byPage.set(key, []);
          byPage.get(key)!.push(s);
        }

        let first = true;
        for (const [pageTitle, sections] of byPage.entries()) {
          if (!first) doc.moveDown(1);
          first = false;

          // Page group heading
          doc
            .fontSize(13)
            .fillColor("#0f172a")
            .text(pageTitle, { underline: false });
          doc
            .moveTo(50, doc.y)
            .lineTo(doc.page.width - 50, doc.y)
            .strokeColor("#e2e8f0")
            .lineWidth(1)
            .stroke();
          doc.moveDown(0.5);

          for (const section of sections) {
            // Section title
            doc
              .fontSize(11)
              .fillColor("#1d4ed8")
              .text(section.sectionTitle);
            doc.moveDown(0.2);
            // Section content
            doc
              .fontSize(9)
              .fillColor("#334155")
              .text(section.content, { lineGap: 2 });
            doc.moveDown(0.8);
          }
        }

        doc.end();
      });
    }),
});
