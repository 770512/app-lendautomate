/**
 * Borrower Portal Router — Sprint 11
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import {
  borrowerLogin,
  validateBorrowerToken,
  deleteBorrowerSession,
  getBorrowerLoanSummary,
  getBorrowerSchedule,
  getBorrowerTransactions,
} from "../borrower.db";
import { getDb } from "../db";
import {
  tenants, borrowerMessages, borrowerDocRequests, borrowerNotifications, loans,
} from "../../drizzle/schema";
import { eq, and, desc, asc } from "drizzle-orm";
import { storagePut, storageGet } from "../storage";
import { notifyOwner } from "../_core/notification";

async function requireBorrowerSession(token: string) {
  const session = await validateBorrowerToken(token);
  if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Session expired. Please log in again." });
  return session;
}

function randomSuffix() {
  return Math.random().toString(36).slice(2, 10);
}

export const borrowerRouter = router({
  getDefaultTenant: publicProcedure
    .query(async () => {
      const db = await getDb();
      if (!db) return null;
      const [tenant] = await db.select({ id: tenants.id, name: tenants.name }).from(tenants).limit(1);
      return tenant ?? null;
    }),

  login: publicProcedure
    .input(z.object({ loanNumber: z.string().min(1).max(50), lastName: z.string().min(1).max(100), tenantId: z.number().int().positive().optional() }))
    .mutation(async ({ input }) => {
      const token = await borrowerLogin(input.loanNumber, input.lastName, input.tenantId);
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED", message: "Loan number or last name not found. Please check your details and try again." });
      return { token };
    }),

  logout: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => { await deleteBorrowerSession(input.token); return { success: true }; }),

  getLoanSummary: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const loan = await getBorrowerLoanSummary(session.loanId, session.tenantId);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found." });
      return loan;
    }),

  getSchedule: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      return getBorrowerSchedule(session.loanId, session.tenantId);
    }),

  getTransactions: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      return getBorrowerTransactions(session.loanId, session.tenantId);
    }),

  getDocRequests: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) return [];
      return db.select().from(borrowerDocRequests)
        .where(and(eq(borrowerDocRequests.loanId, session.loanId), eq(borrowerDocRequests.tenantId, session.tenantId)))
        .orderBy(desc(borrowerDocRequests.createdAt));
    }),

  uploadDocRequest: publicProcedure
    .input(z.object({
      token: z.string(),
      requestId: z.number().int().positive(),
      fileName: z.string().min(1).max(300),
      mimeType: z.string().min(1).max(100),
      fileBase64: z.string().min(1),
      fileSize: z.number().int().positive().max(16 * 1024 * 1024),
    }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [req] = await db.select({ id: borrowerDocRequests.id })
        .from(borrowerDocRequests)
        .where(and(eq(borrowerDocRequests.id, input.requestId), eq(borrowerDocRequests.loanId, session.loanId), eq(borrowerDocRequests.tenantId, session.tenantId)))
        .limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Document request not found." });
      const fileBuffer = Buffer.from(input.fileBase64, "base64");
      const fileKey = `borrower-docs/${session.tenantId}/${session.loanId}/${input.requestId}-${randomSuffix()}-${input.fileName}`;
      const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);
      await db.update(borrowerDocRequests).set({ status: "uploaded", fileUrl: url, fileKey, fileName: input.fileName, fileMimeType: input.mimeType, fileSize: input.fileSize, uploadedAt: new Date() }).where(eq(borrowerDocRequests.id, input.requestId));
      await db.insert(borrowerNotifications).values({ loanId: session.loanId, tenantId: session.tenantId, type: "document_requested", title: "Document Uploaded", body: `Borrower uploaded "${input.fileName}".`, isRead: false });
      // Push notification to lender (platform-level)
      await notifyOwner({ title: "Borrower Document Uploaded", content: `A borrower has uploaded "${input.fileName}" for loan #${session.loanId}. Please review it in the Borrower Portal tab.` }).catch(() => {/* non-critical */});
      return { success: true, fileUrl: url };
    }),

  getMessages: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) return [];
      return db.select().from(borrowerMessages)
        .where(and(eq(borrowerMessages.loanId, session.loanId), eq(borrowerMessages.tenantId, session.tenantId)))
        .orderBy(asc(borrowerMessages.createdAt));
    }),

  sendMessage: publicProcedure
    .input(z.object({ token: z.string(), subject: z.string().max(300).optional(), body: z.string().min(1).max(5000) }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [loan] = await db.select({ borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName }).from(loans).where(eq(loans.id, session.loanId)).limit(1);
      const senderName = loan ? `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower" : "Borrower";
      await db.insert(borrowerMessages).values({ loanId: session.loanId, tenantId: session.tenantId, senderType: "borrower", senderName, subject: input.subject ?? null, body: input.body, isRead: false });
      return { success: true };
    }),

  markMessageRead: publicProcedure
    .input(z.object({ token: z.string(), messageId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) return { success: false };
      await db.update(borrowerMessages).set({ isRead: true, readAt: new Date() }).where(and(eq(borrowerMessages.id, input.messageId), eq(borrowerMessages.loanId, session.loanId)));
      return { success: true };
    }),

  getNotifications: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) return [];
      return db.select().from(borrowerNotifications)
        .where(and(eq(borrowerNotifications.loanId, session.loanId), eq(borrowerNotifications.tenantId, session.tenantId)))
        .orderBy(desc(borrowerNotifications.createdAt)).limit(50);
    }),

  markNotificationRead: publicProcedure
    .input(z.object({ token: z.string(), notificationId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const session = await requireBorrowerSession(input.token);
      const db = await getDb();
      if (!db) return { success: false };
      await db.update(borrowerNotifications).set({ isRead: true, readAt: new Date() }).where(and(eq(borrowerNotifications.id, input.notificationId), eq(borrowerNotifications.loanId, session.loanId)));
      return { success: true };
    }),

  // LENDER-SIDE procedures
  createDocRequest: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive(), dealId: z.number().int().positive().optional(), documentName: z.string().min(1).max(300), description: z.string().max(2000).optional(), dueDate: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      await db.insert(borrowerDocRequests).values({ loanId: input.loanId, dealId: input.dealId ?? null, tenantId, requestedBy: ctx.user.id, documentName: input.documentName, description: input.description ?? null, dueDate: input.dueDate ? new Date(input.dueDate) : null, status: "pending" });
      await db.insert(borrowerNotifications).values({ loanId: input.loanId, tenantId, type: "document_requested", title: "Document Requested", body: `Your lender has requested: "${input.documentName}".`, isRead: false });
      return { success: true };
    }),

  listDocRequests: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      return db.select().from(borrowerDocRequests).where(and(eq(borrowerDocRequests.loanId, input.loanId), eq(borrowerDocRequests.tenantId, tenantId))).orderBy(desc(borrowerDocRequests.createdAt));
    }),

  reviewDocRequest: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive(), status: z.enum(["approved", "rejected", "waived"]), reviewNote: z.string().max(1000).optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const [req] = await db.select({ id: borrowerDocRequests.id, loanId: borrowerDocRequests.loanId, documentName: borrowerDocRequests.documentName }).from(borrowerDocRequests).where(and(eq(borrowerDocRequests.id, input.requestId), eq(borrowerDocRequests.tenantId, tenantId))).limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Document request not found." });
      await db.update(borrowerDocRequests).set({ status: input.status, reviewNote: input.reviewNote ?? null, reviewedAt: new Date() }).where(eq(borrowerDocRequests.id, input.requestId));
      const notifType = input.status === "approved" ? "document_approved" : "document_rejected";
      const notifTitle = input.status === "approved" ? "Document Approved" : input.status === "rejected" ? "Document Rejected" : "Document Waived";
      const notifBody = input.status === "approved" ? `Your document "${req.documentName}" has been approved.` : input.status === "rejected" ? `Your document "${req.documentName}" was rejected. ${input.reviewNote ?? "Please re-upload."}` : `The request for "${req.documentName}" has been waived.`;
      await db.insert(borrowerNotifications).values({ loanId: req.loanId, tenantId, type: notifType, title: notifTitle, body: notifBody, isRead: false });
      return { success: true };
    }),

  lenderSendMessage: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive(), subject: z.string().max(300).optional(), body: z.string().min(1).max(5000) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const senderName = ctx.user.name ?? ctx.user.email ?? "Lender";
      await db.insert(borrowerMessages).values({ loanId: input.loanId, tenantId, senderType: "lender", senderUserId: ctx.user.id, senderName, subject: input.subject ?? null, body: input.body, isRead: false });
      await db.insert(borrowerNotifications).values({ loanId: input.loanId, tenantId, type: "message_received", title: "New Message from Your Lender", body: input.subject ? `Subject: ${input.subject}` : "You have a new message from your lender.", isRead: false });
      return { success: true };
    }),

  lenderListMessages: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      return db.select().from(borrowerMessages).where(and(eq(borrowerMessages.loanId, input.loanId), eq(borrowerMessages.tenantId, tenantId))).orderBy(asc(borrowerMessages.createdAt));
    }),

  lenderMarkMessageRead: protectedProcedure
    .input(z.object({ messageId: z.number().int().positive(), loanId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { success: false };
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      await db.update(borrowerMessages).set({ isRead: true, readAt: new Date() }).where(and(eq(borrowerMessages.id, input.messageId), eq(borrowerMessages.tenantId, tenantId)));
      return { success: true };
    }),

  getDownloadUrl: protectedProcedure
    .input(z.object({ requestId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const [req] = await db.select({
        fileKey: borrowerDocRequests.fileKey,
        fileUrl: borrowerDocRequests.fileUrl,
        fileName: borrowerDocRequests.fileName,
        fileMimeType: borrowerDocRequests.fileMimeType,
        fileSize: borrowerDocRequests.fileSize,
      }).from(borrowerDocRequests)
        .where(and(eq(borrowerDocRequests.id, input.requestId), eq(borrowerDocRequests.tenantId, tenantId)))
        .limit(1);
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Document request not found." });
      if (!req.fileKey) throw new TRPCError({ code: "NOT_FOUND", message: "No file uploaded yet." });
      const { url } = await storageGet(req.fileKey);
      return { url, fileName: req.fileName, fileMimeType: req.fileMimeType, fileSize: req.fileSize };
    }),

  getPortalLink: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
      const [loan] = await db.select({ loanNumber: loans.loanNumber, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName, borrowerEmail: loans.borrowerEmail }).from(loans).where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId))).limit(1);
      if (!loan) throw new TRPCError({ code: "NOT_FOUND", message: "Loan not found." });
      return {
        loanNumber: loan.loanNumber,
        borrowerName: `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim(),
        borrowerEmail: loan.borrowerEmail,
        portalPath: `/borrower/login?loan=${encodeURIComponent(loan.loanNumber ?? "")}`,
      };
    }),
});
