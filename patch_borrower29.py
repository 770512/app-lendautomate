import re

with open("server/routers/borrower.ts", "r") as f:
    content = f.read()

# 1. Add borrowerReengagementLog to schema imports
old_import = "  borrowerPaymentRequests, borrowerNotificationPrefs,"
new_import = "  borrowerPaymentRequests, borrowerNotificationPrefs, borrowerReengagementLog,"
content = content.replace(old_import, new_import, 1)

# 2. Add tenantSettings to imports if not already present
if "tenantSettings" not in content:
    content = content.replace(
        "  tenants, tenantSettings,",
        "  tenants, tenantSettings,",
        1
    )

# 3. New procedures to insert before closing });
new_procedures = """
  // ─── Batch 29: Lender review of payment requests ─────────────────────────────
  getPaymentRequests: protectedProcedure
    .input(z.object({
      tenantId: z.number().int().positive(),
      loanId:   z.number().int().positive().optional(),
      status:   z.string().optional(),
      limit:    z.number().int().min(1).max(100).default(50),
      offset:   z.number().int().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { items: [], total: 0 };
      const conditions: any[] = [eq(borrowerPaymentRequests.tenantId, input.tenantId)];
      if (input.loanId) conditions.push(eq(borrowerPaymentRequests.loanId, input.loanId));
      if (input.status) conditions.push(eq(borrowerPaymentRequests.status, input.status));
      const [items, countRows] = await Promise.all([
        db.select().from(borrowerPaymentRequests)
          .where(and(...conditions))
          .orderBy(desc(borrowerPaymentRequests.createdAt))
          .limit(input.limit)
          .offset(input.offset),
        db.select({ total: sql<number>`COUNT(*)`.as("total") })
          .from(borrowerPaymentRequests)
          .where(and(...conditions)),
      ]);
      return { items, total: Number(countRows[0]?.total ?? 0) };
    }),

  reviewPaymentRequest: protectedProcedure
    .input(z.object({
      requestId:  z.number().int().positive(),
      tenantId:   z.number().int().positive(),
      action:     z.enum(["approve", "decline", "in_review", "complete"]),
      lenderNote: z.string().max(2000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const statusMap: Record<string, string> = {
        approve:   "approved",
        decline:   "declined",
        in_review: "in_review",
        complete:  "completed",
      };
      const newStatus = statusMap[input.action];
      const now = Date.now();
      const [existing] = await db
        .select({ id: borrowerPaymentRequests.id, borrowerEmail: borrowerPaymentRequests.borrowerEmail, loanId: borrowerPaymentRequests.loanId, requestType: borrowerPaymentRequests.requestType })
        .from(borrowerPaymentRequests)
        .where(and(
          eq(borrowerPaymentRequests.id, input.requestId),
          eq(borrowerPaymentRequests.tenantId, input.tenantId),
        ))
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Payment request not found." });
      const resolvedStatuses = ["approved", "declined", "completed"];
      await db.update(borrowerPaymentRequests)
        .set({
          status:           newStatus,
          lenderNote:       input.lenderNote ?? null,
          reviewedByUserId: ctx.user.id,
          reviewedAt:       now,
          updatedAt:        now,
          ...(resolvedStatuses.includes(newStatus) ? { resolvedAt: now } : {}),
        })
        .where(eq(borrowerPaymentRequests.id, input.requestId));
      try {
        await broadcastToBorrower(existing.loanId, {
          type:    "payment_request_reviewed",
          message: `Your ${existing.requestType.replace(/_/g, " ")} request has been ${newStatus}.`,
          status:  newStatus,
        });
      } catch (_) { /* non-fatal */ }
      return { success: true, newStatus };
    }),

  // ─── Batch 29: Send re-engagement email to dark borrower ─────────────────────
  sendReEngagementEmail: protectedProcedure
    .input(z.object({
      tenantId:      z.number().int().positive(),
      loanId:        z.number().int().positive(),
      borrowerEmail: z.string().email(),
      borrowerName:  z.string().optional(),
      portalUrl:     z.string().url().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [branding] = await db
        .select({
          companyName:  sql<string>`COALESCE(ts.companyName, t.name)`.as("companyName"),
          logoUrl:      sql<string>`COALESCE(ts.logoUrl, t.logoUrl)`.as("logoUrl"),
          primaryColor: sql<string>`COALESCE(ts.primaryColor, t.primaryColor)`.as("primaryColor"),
        })
        .from(tenants)
        .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
        .where(eq(tenants.id, input.tenantId))
        .limit(1);
      const companyName  = branding?.companyName  ?? "Your Lender";
      const logoUrl      = branding?.logoUrl      ?? "";
      const primaryColor = branding?.primaryColor ?? "#1e3a5f";
      const portalUrl    = input.portalUrl        ?? "https://portal.example.com";
      const borrowerName = input.borrowerName     ?? "Borrower";
      const year = new Date().getFullYear();
      const logoHtml = logoUrl
        ? `<img src="${logoUrl}" alt="${companyName}" height="40" style="max-height:40px;display:block;margin:0 auto 8px;"/>`
        : "";
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="font-family:Arial,sans-serif;background:#f5f5f5;margin:0;padding:0;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
      <tr><td style="background:${primaryColor};padding:24px 32px;text-align:center;">${logoHtml}
        <span style="color:#ffffff;font-size:20px;font-weight:700;">${companyName}</span>
      </td></tr>
      <tr><td style="padding:32px;">
        <h2 style="color:#1a1a1a;margin:0 0 16px;">We miss you, ${borrowerName}!</h2>
        <p style="color:#444;line-height:1.6;margin:0 0 16px;">It looks like you haven't logged into your borrower portal recently. Your portal gives you instant access to your loan details, payment schedule, documents, and more.</p>
        <p style="color:#444;line-height:1.6;margin:0 0 24px;">Click below to log back in and stay on top of your loan.</p>
        <div style="text-align:center;margin:0 0 24px;">
          <a href="${portalUrl}" style="background:${primaryColor};color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:6px;font-size:16px;font-weight:600;display:inline-block;">Access Your Portal</a>
        </div>
        <p style="color:#888;font-size:13px;margin:0;">If you have any questions, please contact us directly and we'll be happy to help.</p>
      </td></tr>
      <tr><td style="background:#f9f9f9;padding:16px 32px;text-align:center;border-top:1px solid #eee;">
        <p style="color:#aaa;font-size:12px;margin:0;">&copy; ${year} ${companyName}. This email was sent by your lender via LendAutomate.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
      await sendEmail({
        to:      input.borrowerEmail,
        subject: `${companyName}: We'd love to hear from you — log back into your portal`,
        html,
      });
      await db.insert(borrowerReengagementLog).values({
        tenantId:       input.tenantId,
        loanId:         input.loanId,
        borrowerEmail:  input.borrowerEmail,
        sentByUserId:   ctx.user.id,
        sentAt:         Date.now(),
        emailDelivered: 1,
      });
      return { success: true };
    }),
"""

# Insert before the last closing });
closing = "\n});"
last_idx = content.rfind(closing)
if last_idx == -1:
    print("ERROR: could not find closing });")
else:
    content = content[:last_idx] + new_procedures + closing
    with open("server/routers/borrower.ts", "w") as f:
        f.write(content)
    print("Done — procedures added")
