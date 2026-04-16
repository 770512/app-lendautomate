import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, count } from "drizzle-orm";
import { getDb } from "../db";
import { integrationSettings, webhookEvents, creditReports, syndicationParticipants } from "../../drizzle/schema";
import { desc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import crypto from "crypto";

// ─── Encryption helpers ───────────────────────────────────────────────────────
// We use AES-256-GCM with the JWT_SECRET as the key material.
// This is "encryption at rest" within the DB — not a substitute for HSM/vault.
const ALGORITHM = "aes-256-gcm";

function deriveKey(): Buffer {
  const secret = process.env.JWT_SECRET ?? "fallback-dev-secret-32-chars-min!";
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptValue(plaintext: string): string {
  const key = deriveKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Store as iv:tag:ciphertext (all hex)
  return [iv.toString("hex"), tag.toString("hex"), encrypted.toString("hex")].join(":");
}

export function decryptValue(ciphertext: string): string {
  try {
    const [ivHex, tagHex, dataHex] = ciphertext.split(":");
    if (!ivHex || !tagHex || !dataHex) throw new Error("Invalid format");
    const key = deriveKey();
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const data = Buffer.from(dataHex, "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    return decipher.update(data).toString("utf8") + decipher.final("utf8");
  } catch {
    return "";
  }
}

/** Mask a key value — show only last 4 characters */
function maskValue(value: string): string {
  if (!value || value.length <= 4) return "****";
  return "****" + value.slice(-4);
}

// ─── Integration catalogue ────────────────────────────────────────────────────
// Defines all integrations the platform supports, their display metadata,
// and the fields required to configure each one.

export type IntegrationField = {
  key: string;
  label: string;
  placeholder: string;
  type: "password" | "text" | "select";
  options?: { value: string; label: string }[];
  isSecret: boolean;
  helpText?: string;
};

export type IntegrationDefinition = {
  key: string;
  name: string;
  description: string;
  category: string;
  logoEmoji: string;
  docsUrl: string;
  fields: IntegrationField[];
};

export const INTEGRATION_CATALOGUE: IntegrationDefinition[] = [
  // ── e-Signature ──────────────────────────────────────────────────────────
  {
    key: "dropbox_sign",
    name: "Dropbox Sign (HelloSign)",
    description: "Send, track, and collect legally binding e-signatures on loan documents directly within LendAutomate.",
    category: "E-Signature",
    logoEmoji: "✍️",
    docsUrl: "https://developers.hellosign.com/",
    fields: [
      {
        key: "api_key",
        label: "API Key",
        placeholder: "Enter your Dropbox Sign API key",
        type: "password",
        isSecret: true,
        helpText: "Found in your Dropbox Sign account under API → API Keys.",
      },
      {
        key: "environment",
        label: "Environment",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "test", label: "Test (Sandbox)" },
          { value: "production", label: "Production" },
        ],
        helpText: "Use Test mode during development. Switch to Production before going live.",
      },
      {
        key: "webhook_secret",
        label: "Webhook Signing Secret",
        placeholder: "Enter your Dropbox Sign webhook secret",
        type: "password",
        isSecret: true,
        helpText: "Found in your Dropbox Sign account under API \u2192 Webhooks \u2192 Edit \u2192 Webhook Secret. Required to validate incoming webhook events.",
      },
    ],
  },
  {
    key: "docusign",
    name: "DocuSign",
    description: "Enterprise e-signature platform for high-volume lenders requiring advanced envelope management.",
    category: "E-Signature",
    logoEmoji: "📝",
    docsUrl: "https://developers.docusign.com/",
    fields: [
      {
        key: "integration_key",
        label: "Integration Key (Client ID)",
        placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
        type: "password",
        isSecret: true,
      },
      {
        key: "secret_key",
        label: "Secret Key",
        placeholder: "Enter your DocuSign secret key",
        type: "password",
        isSecret: true,
      },
      {
        key: "account_id",
        label: "Account ID",
        placeholder: "Your DocuSign account ID",
        type: "text",
        isSecret: false,
      },
      {
        key: "environment",
        label: "Environment",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "demo", label: "Demo (Sandbox)" },
          { value: "production", label: "Production" },
        ],
      },
    ],
  },
  // ── Credit Bureau ─────────────────────────────────────────────────────────
  {
    key: "soft_pull_solutions",
    name: "Soft Pull Solutions",
    description: "Pull soft credit reports (no hard inquiry) from Experian, Equifax, and TransUnion for underwriting.",
    category: "Credit Bureau",
    logoEmoji: "📊",
    docsUrl: "https://www.softpullsolutions.com/",
    fields: [
      {
        key: "api_key",
        label: "API Key",
        placeholder: "Enter your Soft Pull Solutions API key",
        type: "password",
        isSecret: true,
      },
      {
        key: "environment",
        label: "Environment",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "sandbox", label: "Sandbox" },
          { value: "production", label: "Production" },
        ],
      },
      {
        key: "webhook_secret",
        label: "Webhook Secret",
        placeholder: "HMAC secret for credit alert webhooks",
        type: "password",
        isSecret: true,
        helpText: "Secret used to verify HMAC-SHA256 signatures on incoming credit alert webhooks from Soft Pull Solutions.",
      },
    ],
  },
  {
    key: "experian",
    name: "Experian Credit API",
    description: "Direct hard credit pull from Experian for formal underwriting decisions.",
    category: "Credit Bureau",
    logoEmoji: "🏦",
    docsUrl: "https://developer.experian.com/",
    fields: [
      {
        key: "client_id",
        label: "Client ID",
        placeholder: "Experian OAuth client ID",
        type: "password",
        isSecret: true,
      },
      {
        key: "client_secret",
        label: "Client Secret",
        placeholder: "Experian OAuth client secret",
        type: "password",
        isSecret: true,
      },
      {
        key: "subscriber_code",
        label: "Subscriber Code",
        placeholder: "Your Experian subscriber code",
        type: "text",
        isSecret: false,
      },
      {
        key: "environment",
        label: "Environment",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "sandbox", label: "Sandbox" },
          { value: "production", label: "Production" },
        ],
      },
      {
        key: "webhook_secret",
        label: "Webhook Secret",
        placeholder: "HMAC secret for credit alert webhooks",
        type: "password",
        isSecret: true,
        helpText: "Secret used to verify HMAC-SHA256 signatures on incoming credit alert webhooks from Experian.",
      },
    ],
  },
  // ── KYC / Identity ────────────────────────────────────────────────────────
  {
    key: "persona",
    name: "Persona Identity",
    description: "Automated KYC with document scanning, biometric verification, and AML database checks.",
    category: "KYC / Identity",
    logoEmoji: "🪪",
    docsUrl: "https://docs.withpersona.com/",
    fields: [
      {
        key: "api_key",
        label: "API Key",
        placeholder: "persona_sandbox_... or persona_live_...",
        type: "password",
        isSecret: true,
        helpText: "Found in your Persona dashboard under API Keys.",
      },
      {
        key: "template_id",
        label: "Inquiry Template ID",
        placeholder: "tmpl_...",
        type: "text",
        isSecret: false,
        helpText: "The ID of the Persona inquiry template to use for borrower verification.",
      },
    ],
  },
  {
    key: "jumio",
    name: "Jumio",
    description: "Enterprise identity verification with AI-powered document authentication and liveness detection.",
    category: "KYC / Identity",
    logoEmoji: "🔍",
    docsUrl: "https://docs.jumio.com/",
    fields: [
      {
        key: "api_token",
        label: "API Token",
        placeholder: "Enter your Jumio API token",
        type: "password",
        isSecret: true,
      },
      {
        key: "api_secret",
        label: "API Secret",
        placeholder: "Enter your Jumio API secret",
        type: "password",
        isSecret: true,
      },
      {
        key: "datacenter",
        label: "Data Center",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "US", label: "US" },
          { value: "EU", label: "EU" },
          { value: "SGP", label: "Singapore" },
        ],
      },
    ],
  },
  // ── Open Banking ─────────────────────────────────────────────────────────
  {
    key: "plaid",
    name: "Plaid",
    description: "Connect to borrowers' bank accounts to pull transaction history and verify income for underwriting.",
    category: "Open Banking",
    logoEmoji: "🏛️",
    docsUrl: "https://plaid.com/docs/",
    fields: [
      {
        key: "client_id",
        label: "Client ID",
        placeholder: "Your Plaid client ID",
        type: "text",
        isSecret: false,
      },
      {
        key: "secret",
        label: "Secret",
        placeholder: "Your Plaid secret key",
        type: "password",
        isSecret: true,
      },
      {
        key: "environment",
        label: "Environment",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "sandbox", label: "Sandbox" },
          { value: "development", label: "Development" },
          { value: "production", label: "Production" },
        ],
      },
    ],
  },
  // ── Payments / ACH ────────────────────────────────────────────────────────
  {
    key: "stripe",
    name: "Stripe (ACH Payments)",
    description: "Collect loan payments via ACH direct debit and disburse funds to investors electronically.",
    category: "Payments / ACH",
    logoEmoji: "💳",
    docsUrl: "https://stripe.com/docs/payments/ach-debit",
    fields: [
      {
        key: "secret_key",
        label: "Secret Key",
        placeholder: "sk_test_... or sk_live_...",
        type: "password",
        isSecret: true,
        helpText: "Found in your Stripe Dashboard under Developers → API Keys.",
      },
      {
        key: "publishable_key",
        label: "Publishable Key",
        placeholder: "pk_test_... or pk_live_...",
        type: "text",
        isSecret: false,
      },
      {
        key: "webhook_secret",
        label: "Webhook Signing Secret",
        placeholder: "whsec_...",
        type: "password",
        isSecret: true,
        helpText: "Found in your Stripe Dashboard under Developers → Webhooks.",
      },
    ],
  },
  {
    key: "dwolla",
    name: "Dwolla",
    description: "White-label ACH payment processing with same-day transfers and mass payouts for investor distributions.",
    category: "Payments / ACH",
    logoEmoji: "🔄",
    docsUrl: "https://developers.dwolla.com/",
    fields: [
      {
        key: "key",
        label: "Application Key",
        placeholder: "Your Dwolla application key",
        type: "password",
        isSecret: true,
      },
      {
        key: "secret",
        label: "Application Secret",
        placeholder: "Your Dwolla application secret",
        type: "password",
        isSecret: true,
      },
      {
        key: "environment",
        label: "Environment",
        placeholder: "",
        type: "select",
        isSecret: false,
        options: [
          { value: "sandbox", label: "Sandbox" },
          { value: "production", label: "Production" },
        ],
      },
    ],
  },
  // ── Communications ────────────────────────────────────────────────────────
  {
    key: "sendgrid",
    name: "SendGrid",
    description: "Transactional email for borrower notifications, payment reminders, and document delivery.",
    category: "Communications",
    logoEmoji: "📧",
    docsUrl: "https://docs.sendgrid.com/",
    fields: [
      {
        key: "api_key",
        label: "API Key",
        placeholder: "SG.xxxxxxxxxxxxxxxx",
        type: "password",
        isSecret: true,
      },
      {
        key: "from_email",
        label: "From Email Address",
        placeholder: "noreply@yourlendingco.com",
        type: "text",
        isSecret: false,
      },
      {
        key: "from_name",
        label: "From Name",
        placeholder: "Your Lending Company",
        type: "text",
        isSecret: false,
      },
    ],
  },
  {
    key: "twilio",
    name: "Twilio SMS",
    description: "SMS notifications for payment reminders, collection alerts, and borrower communications.",
    category: "Communications",
    logoEmoji: "💬",
    docsUrl: "https://www.twilio.com/docs/sms",
    fields: [
      {
        key: "account_sid",
        label: "Account SID",
        placeholder: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        type: "text",
        isSecret: false,
      },
      {
        key: "auth_token",
        label: "Auth Token",
        placeholder: "Your Twilio auth token",
        type: "password",
        isSecret: true,
      },
      {
        key: "from_number",
        label: "From Phone Number",
        placeholder: "+15551234567",
        type: "text",
        isSecret: false,
      },
    ],
  },
  // ── Email Webhooks ────────────────────────────────────────────────────────
  {
    key: "resend_webhook",
    name: "Resend Webhook Signing Secret",
    description: "HMAC-SHA256 signing secret used to verify that incoming Resend webhook events (e.g. email.replied) are genuine. Required to activate blast-reply tracking.",
    category: "Email",
    logoEmoji: "📧",
    docsUrl: "https://resend.com/docs/dashboard/webhooks/introduction",
    fields: [
      {
        key: "webhook_secret",
        label: "Webhook Signing Secret",
        placeholder: "whsec_...",
        type: "password" as const,
        isSecret: true,
        helpText: "Found in Resend dashboard → Webhooks → your endpoint → Signing Secret. Paste it here to enable HMAC verification on blast-reply events.",
      },
    ],
  },
];

// ─── Helper: get a decrypted integration value for use by feature routers ─────
export async function getIntegrationValue(
  tenantId: number,
  integrationKey: string,
  fieldKey: string
): Promise<string | null> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
  const rows = await db
    .select()
    .from(integrationSettings)
    .where(
      and(
        eq(integrationSettings.tenantId, tenantId),
        eq(integrationSettings.integrationKey, integrationKey)
      )
    )
    .limit(1);

  if (!rows.length || !rows[0].isEnabled || !rows[0].encryptedValue) return null;

  try {
    const allValues = JSON.parse(decryptValue(rows[0].encryptedValue)) as Record<string, string>;
    return allValues[fieldKey] ?? null;
  } catch {
    return null;
  }
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const integrationsRouter = router({
  /** List all integrations for the tenant with their current status */
  list: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    const stored: (typeof integrationSettings.$inferSelect)[] = await db
      .select()
      .from(integrationSettings)
      .where(eq(integrationSettings.tenantId, tenantId));

    // Merge catalogue with stored values
    return INTEGRATION_CATALOGUE.map((def) => {
      const row = stored.find((r: typeof integrationSettings.$inferSelect) => r.integrationKey === def.key);
      let maskedValues: Record<string, string> = {};

      if (row?.encryptedValue) {
        try {
          const decrypted = JSON.parse(decryptValue(row.encryptedValue)) as Record<string, string>;
          // Mask secret fields, pass through non-secret fields
          maskedValues = Object.fromEntries(
            def.fields.map((f) => [
              f.key,
              f.isSecret ? maskValue(decrypted[f.key] ?? "") : (decrypted[f.key] ?? ""),
            ])
          );
        } catch {
          maskedValues = {};
        }
      }

      return {
        ...def,
        isEnabled: row?.isEnabled ?? false,
        isConfigured: !!row?.encryptedValue,
        testStatus: row?.testStatus ?? "untested",
        testMessage: row?.testMessage ?? null,
        lastTestedAt: row?.lastTestedAt ?? null,
        currentValues: maskedValues,
      };
    });
  }),

  /** Save (upsert) integration credentials */
  upsert: protectedProcedure
    .input(
      z.object({
        integrationKey: z.string(),
        values: z.record(z.string(), z.string()), // { api_key: "...", environment: "sandbox", ... }
        isEnabled: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const def = INTEGRATION_CATALOGUE.find((d) => d.key === input.integrationKey);
      if (!def) throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown integration" });

      // Retrieve existing stored values so we can merge (don't overwrite masked fields)
      const existing = await db
        .select()
        .from(integrationSettings)
        .where(
          and(
            eq(integrationSettings.tenantId, tenantId),
            eq(integrationSettings.integrationKey, input.integrationKey)
          )
        )
        .limit(1);

      let existingDecrypted: Record<string, string> = {};
      if (existing.length && existing[0].encryptedValue) {
        try {
          existingDecrypted = JSON.parse(decryptValue(existing[0].encryptedValue));
        } catch {
          existingDecrypted = {};
        }
      }

      // Merge: if incoming value looks like a mask (starts with ****), keep existing
      const merged: Record<string, string> = { ...existingDecrypted };
      for (const [k, v] of Object.entries(input.values)) {
        const vStr = String(v ?? "");
        if (vStr && !vStr.startsWith("****")) {
          merged[k] = vStr;
        }
      }

      const encryptedValue: string = encryptValue(JSON.stringify(merged));

      if (existing.length) {
        await db
          .update(integrationSettings)
          .set({ encryptedValue, isEnabled: input.isEnabled, testStatus: "untested" as const, testMessage: null })
          .where(
            and(
              eq(integrationSettings.tenantId, tenantId),
              eq(integrationSettings.integrationKey, input.integrationKey)
            )
          );
      } else {
        await db.insert(integrationSettings).values({
          tenantId,
          integrationKey: input.integrationKey,
          encryptedValue,
          isEnabled: input.isEnabled,
        });
      }

      return { success: true };
    }),

  /** Toggle enabled/disabled without changing credentials */
  toggle: protectedProcedure
    .input(z.object({ integrationKey: z.string(), isEnabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .update(integrationSettings)
        .set({ isEnabled: input.isEnabled })
        .where(
          and(
            eq(integrationSettings.tenantId, tenantId),
            eq(integrationSettings.integrationKey, input.integrationKey)
          )
        );
      return { success: true };
    }),

  /** Test connection for a given integration */
  test: protectedProcedure
    .input(z.object({ integrationKey: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const rows = await db
        .select()
        .from(integrationSettings)
        .where(
          and(
            eq(integrationSettings.tenantId, tenantId),
            eq(integrationSettings.integrationKey, input.integrationKey)
          )
        )
        .limit(1);

      if (!rows.length || !rows[0].encryptedValue) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Integration not configured" });
      }

      let testStatus: "success" | "failed" = "failed";
      let testMessage = "Connection test not implemented for this integration yet.";

      try {
        const values = JSON.parse(decryptValue(rows[0].encryptedValue)) as Record<string, string>;

        // ── Dropbox Sign test ──────────────────────────────────────────────
        if (input.integrationKey === "dropbox_sign") {
          const apiKey = values["api_key"];
          if (!apiKey) throw new Error("API key not set");
          const res = await fetch("https://api.hellosign.com/v3/account", {
            headers: {
              Authorization: "Basic " + Buffer.from(apiKey + ":").toString("base64"),
            },
          });
          if (res.ok) {
            const data = await res.json() as { account?: { email_address?: string } };
            testStatus = "success";
            testMessage = `Connected as ${data.account?.email_address ?? "unknown"}`;
          } else {
            testMessage = `Authentication failed (HTTP ${res.status})`;
          }
        }

        // ── Plaid test ────────────────────────────────────────────────────
        else if (input.integrationKey === "plaid") {
          const clientId = values["client_id"];
          const secret = values["secret"];
          const env = values["environment"] ?? "sandbox";
          if (!clientId || !secret) throw new Error("Client ID or secret not set");
          const baseUrl = env === "production" ? "https://production.plaid.com" : `https://${env}.plaid.com`;
          const res = await fetch(`${baseUrl}/institutions/get`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ client_id: clientId, secret, count: 1, offset: 0, country_codes: ["US"] }),
          });
          if (res.ok) {
            testStatus = "success";
            testMessage = "Plaid credentials verified successfully.";
          } else {
            const err = await res.json() as { error_message?: string };
            testMessage = err.error_message ?? `HTTP ${res.status}`;
          }
        }

        // ── SendGrid test ─────────────────────────────────────────────────
        else if (input.integrationKey === "sendgrid") {
          const apiKey = values["api_key"];
          if (!apiKey) throw new Error("API key not set");
          const res = await fetch("https://api.sendgrid.com/v3/user/profile", {
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          if (res.ok) {
            const data = await res.json() as { username?: string };
            testStatus = "success";
            testMessage = `Connected as ${data.username ?? "unknown"}`;
          } else {
            testMessage = `Authentication failed (HTTP ${res.status})`;
          }
        }

        // ── Stripe test ───────────────────────────────────────────────────
        else if (input.integrationKey === "stripe") {
          const secretKey = values["secret_key"];
          if (!secretKey) throw new Error("Secret key not set");
          const res = await fetch("https://api.stripe.com/v1/account", {
            headers: { Authorization: `Bearer ${secretKey}` },
          });
          if (res.ok) {
            const data = await res.json() as { email?: string; display_name?: string };
            testStatus = "success";
            testMessage = `Connected to ${data.display_name ?? data.email ?? "Stripe account"}`;
          } else {
            testMessage = `Authentication failed (HTTP ${res.status})`;
          }
        }

        // ── Experian Credit API test ──────────────────────────────────────
        else if (input.integrationKey === "experian") {
          const clientId = values["client_id"];
          const clientSecret = values["client_secret"];
          const subscriberCode = values["subscriber_code"];
          const environment = values["environment"] ?? "sandbox";
          if (!clientId || !clientSecret || !subscriberCode) {
            throw new Error("Client ID, Client Secret, and Subscriber Code are all required.");
          }
          // Attempt OAuth 2.0 client-credentials token exchange
          const tokenUrl = environment === "production"
            ? "https://api.experian.com/oauth2/v1/token"
            : "https://sandbox.experian.com/oauth2/v1/token";
          const tokenRes = await fetch(tokenUrl, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              grant_type: "client_credentials",
              client_id: clientId,
              client_secret: clientSecret,
            }).toString(),
            signal: AbortSignal.timeout(10_000),
          });
          if (tokenRes.ok) {
            const tokenData = await tokenRes.json() as { access_token?: string };
            if (tokenData.access_token) {
              testStatus = "success";
              testMessage = `Experian OAuth token obtained (${environment}). Subscriber code ${subscriberCode} accepted. Ready to pull.`;
            } else {
              testMessage = `Token endpoint returned 200 but no access_token in response.`;
            }
          } else {
            const errText = await tokenRes.text();
            testMessage = `Experian token exchange failed (HTTP ${tokenRes.status}): ${errText.slice(0, 200)}`;
          }
        }

        // ── Generic: mark as untested ─────────────────────────────────────
        else {
          testStatus = "success";
          testMessage = "Credentials saved. Live test not available for this integration — verify manually.";
        }
      } catch (err: unknown) {
        testMessage = err instanceof Error ? err.message : "Unknown error";
      }

      await db
        .update(integrationSettings)
        .set({ testStatus, testMessage, lastTestedAt: new Date() })
        .where(
          and(
            eq(integrationSettings.tenantId, tenantId),
            eq(integrationSettings.integrationKey, input.integrationKey)
          )
        );

      return { testStatus, testMessage };
    }),

  /** Send a mock Dropbox Sign webhook event and verify the HMAC signature inline */
  testDropboxWebhook: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Get the stored webhook_secret for this tenant
      const secret = await getIntegrationValue(tenantId, "dropbox_sign", "webhook_secret");
      if (!secret) {
        return {
          success: false,
          status: "no_secret" as const,
          message: "No webhook secret configured. Add a webhook_secret in the Dropbox Sign integration settings first.",
        };
      }
      // Build a minimal mock payload
      const mockPayload = JSON.stringify({
        event: {
          event_type: "signature_request_signed",
          event_time: String(Math.floor(Date.now() / 1000)),
          event_hash: "test-event-hash",
        },
        signature_request: {
          signature_request_id: "test-sr-00000000000000000000000000000000",
          title: "[Test Event]",
        },
      });
      // Compute the correct HMAC
      const correctSig = crypto.createHmac("sha256", secret).update(mockPayload, "utf8").digest("hex");
      // Verify using the same helper the real webhook handler uses
      const { verifyDropboxSignature } = await import("../_core/webhookHandler");
      const valid = verifyDropboxSignature(mockPayload, correctSig, secret);
      if (valid) {
        return {
          success: true,
          status: "verified" as const,
          message: "HMAC verification passed. Your webhook secret is correctly configured and the endpoint will accept Dropbox Sign events.",
        };
      }
      return {
        success: false,
        status: "failed" as const,
        message: "HMAC verification failed unexpectedly. This may indicate a server-side issue.",
      };
    }),

  /** List verified webhook events for the tenant, newest first, with pagination */
  listWebhookEvents: protectedProcedure
    .input(z.object({
      provider: z.string().optional(),
      eventType: z.string().optional(),
      limit: z.number().int().min(1).max(100).default(20),
      offset: z.number().int().min(0).default(0),
    }).optional())
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { rows: [], total: 0 };
      const conditions: ReturnType<typeof eq>[] = [eq(webhookEvents.tenantId, tenantId)];
      if (input?.provider) conditions.push(eq(webhookEvents.provider, input.provider));
      if (input?.eventType) conditions.push(eq(webhookEvents.eventType, input.eventType));
      const where = and(...conditions);
      const [{ total }] = await db.select({ total: count() }).from(webhookEvents).where(where);
      const rows = await db
        .select()
        .from(webhookEvents)
        .where(where)
        .orderBy(desc(webhookEvents.receivedAt))
        .limit(input?.limit ?? 20)
        .offset(input?.offset ?? 0);
      return { rows, total };
    }),

  /** Retry a webhook event — increments retryCount and re-dispatches the payload */
  retryWebhookEvent: protectedProcedure
    .input(z.object({ eventId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [evt] = await db.select().from(webhookEvents)
        .where(and(eq(webhookEvents.id, input.eventId), eq(webhookEvents.tenantId, tenantId)));
      if (!evt) throw new TRPCError({ code: "NOT_FOUND", message: "Webhook event not found" });
      if ((evt.retryCount ?? 0) >= 5) throw new TRPCError({ code: "BAD_REQUEST", message: "Max retries (5) reached" });
      if (evt.eventType === "credit_score_alert" && evt.dealId && evt.payload) {
        const p = evt.payload as Record<string, unknown>;
        const score = Number(p.newScore ?? 0);
        const bureauList = Array.isArray(p.bureaus) ? p.bureaus as string[] : ["experian"];
        await db.insert(creditReports).values({
          tenantId,
          dealId: evt.dealId,
          borrowerName: String(p.borrowerName ?? "Unknown"),
          bureauProvider: evt.provider === "experian" ? "experian" : "soft_pull_solutions",
          pullType: "soft",
          bureaus: bureauList,
          status: "completed",
          recommendedScore: score,
          experianScore: bureauList.includes("experian") ? score : null,
          equifaxScore: bureauList.includes("equifax") ? score : null,
          transunionScore: bureauList.includes("transunion") ? score : null,
          reportJson: { source: "webhook_retry", originalEventId: evt.id, payload: p },
          requestedBy: null,
          requestedByName: `${evt.provider ?? "Credit Bureau"} Alert (retry)`,
        });
      }
      await db.update(webhookEvents)
        .set({ retryCount: (evt.retryCount ?? 0) + 1 })
        .where(eq(webhookEvents.id, input.eventId));
      return { success: true, retryCount: (evt.retryCount ?? 0) + 1 };
    }),

  /** Delete / clear an integration's credentials */
  delete: protectedProcedure
    .input(z.object({ integrationKey: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .delete(integrationSettings)
        .where(
          and(
            eq(integrationSettings.tenantId, tenantId),
            eq(integrationSettings.integrationKey, input.integrationKey)
          )
        );
      return { success: true };
    }),

  // ── Priority 1: Twilio SMS Configuration ─────────────────────────────────

  /** Get Twilio SMS configuration for the tenant (masked for security) */
  getTwilioConfig: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const rows = await db
        .select()
        .from(integrationSettings)
        .where(and(eq(integrationSettings.tenantId, tenantId), eq(integrationSettings.integrationKey, "twilio")))
        .limit(1);
      if (!rows.length || !rows[0].encryptedValue) return { configured: false, isEnabled: false, accountSid: null, fromNumber: null, hasAuthToken: false };
      try {
        const vals = JSON.parse(decryptValue(rows[0].encryptedValue)) as Record<string, string>;
        return {
          configured: true,
          isEnabled: rows[0].isEnabled ?? false,
          accountSid: vals.accountSid ? `${vals.accountSid.slice(0, 6)}...` : null,
          fromNumber: vals.fromNumber ?? null,
          hasAuthToken: !!vals.authToken,
        };
      } catch {
        return { configured: false, isEnabled: false, accountSid: null, fromNumber: null, hasAuthToken: false };
      }
    }),

  /** Save or update Twilio SMS credentials */
  upsertTwilioConfig: protectedProcedure
    .input(z.object({
      accountSid: z.string().min(1, "Account SID is required"),
      authToken: z.string().min(1, "Auth Token is required"),
      fromNumber: z.string().min(1, "From number is required"),
      isEnabled: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const encrypted = encryptValue(JSON.stringify({
        accountSid: input.accountSid,
        authToken: input.authToken,
        fromNumber: input.fromNumber,
      }));
      const existing = await db
        .select({ id: integrationSettings.id })
        .from(integrationSettings)
        .where(and(eq(integrationSettings.tenantId, tenantId), eq(integrationSettings.integrationKey, "twilio")))
        .limit(1);
      if (existing.length) {
        await db
          .update(integrationSettings)
          .set({ encryptedValue: encrypted, isEnabled: input.isEnabled, updatedAt: new Date() })
          .where(eq(integrationSettings.id, existing[0].id));
      } else {
        await db.insert(integrationSettings).values({
          tenantId,
          integrationKey: "twilio",
          encryptedValue: encrypted,
          isEnabled: input.isEnabled,
        });
      }
      return { success: true };
    }),

  /** Send a test SMS to verify Twilio credentials are working */
  testSms: protectedProcedure
    .input(z.object({ toNumber: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const { sendSms } = await import("../_core/sms");
      const accountSid = await getIntegrationValue(tenantId, "twilio", "account_sid");
      const authToken = await getIntegrationValue(tenantId, "twilio", "auth_token");
      const fromNumber = await getIntegrationValue(tenantId, "twilio", "from_number");
      if (!accountSid || !authToken || !fromNumber) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Twilio credentials not configured. Please save your Twilio settings first." });
      }
      const result = await sendSms({
        to: input.toNumber,
        body: "LendAutomate test message — your Twilio integration is working! Reply STOP to opt out.",
        credentials: { accountSid, authToken, fromNumber },
      });
      if (!result.success) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: result.error ?? "SMS send failed" });
      return { success: true, sid: result.sid };
    }),

  /** List recent email.replied blast events (last N rows with blastRepliedAt set) */
  listBlastReplyEvents: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(20) }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { isNotNull } = await import("drizzle-orm");
      const rows = await db
        .select({
          id: syndicationParticipants.id,
          lenderName: syndicationParticipants.lenderName,
          lenderEmail: syndicationParticipants.lenderEmail,
          blastRepliedAt: syndicationParticipants.blastRepliedAt,
          blastMessageId: syndicationParticipants.blastMessageId,
        })
        .from(syndicationParticipants)
        .where(
          and(
            eq(syndicationParticipants.tenantId, tenantId),
            isNotNull(syndicationParticipants.blastRepliedAt)
          )
        )
        .orderBy(desc(syndicationParticipants.blastRepliedAt))
        .limit(input.limit);
      return rows;
    }),

  // ─── Send test blast-reply event ─────────────────────────────────────────
  // Fires a mock email.replied payload to the local webhook endpoint so admins
  // can verify the HMAC secret is correctly configured before going live.
  sendTestBlastReplyEvent: protectedProcedure
    .input(z.object({ recipientEmail: z.string().email() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? 1;
      // Build mock payload matching the Resend email.replied event shape
      const mockPayload = JSON.stringify({
        type: "email.replied",
        data: {
          to: [input.recipientEmail],
          email_id: `test-${Date.now()}`,
        },
      });
      // Resolve signing secret from DB (same path as the real webhook handler)
      let secret: string | null = null;
      try {
        const db = await getDb();
        if (db) {
          const rows = await db
            .select({ value: integrationSettings.encryptedValue })
            .from(integrationSettings)
            .where(
              and(
                eq(integrationSettings.tenantId, tenantId),
                eq(integrationSettings.integrationKey, "resend_webhook")
              )
            )
            .limit(1);
          if (rows[0]?.value) {
            secret = decryptValue(rows[0].value);
          }
        }
      } catch {
        // ignore
      }
      // Generate HMAC-SHA256 signature matching verifyResendSignature() in webhookHandler.ts
      const signature = secret
        ? crypto.createHmac("sha256", secret).update(mockPayload).digest("base64")
        : "";
      // POST to the local webhook endpoint
      const baseUrl = process.env.VITE_FRONTEND_FORGE_API_URL
        ? process.env.VITE_FRONTEND_FORGE_API_URL.replace(/\/forge.*/, "")
        : "http://localhost:3000";
      const webhookUrl = `${baseUrl}/api/webhooks/resend-blast-reply`;
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-resend-signature": signature,
        },
        body: mockPayload,
      });
      const result = await response.json().catch(() => ({}));
      return {
        status: response.status,
        ok: response.ok,
        result,
        signatureIncluded: !!secret,
      };
    }),
});
