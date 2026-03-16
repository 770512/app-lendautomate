/**
 * SMS helper — Sprint 6
 *
 * Sends SMS messages via Twilio.
 *
 * Credential resolution order (first non-empty wins):
 *   1. Explicitly passed `credentials` object (sourced from integration_settings DB via
 *      getIntegrationValue — preferred, so admins can configure in Settings → Integrations)
 *   2. Environment variables: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER
 *
 * Falls back gracefully (returns success:false) when credentials are not configured
 * so callers can degrade to email without crashing.
 */

export interface TwilioCredentials {
  accountSid: string;
  authToken: string;
  fromNumber: string;
}

interface SendSmsParams {
  to: string;
  body: string;
  /** Optional: DB-sourced credentials from integration_settings (preferred over env vars) */
  credentials?: TwilioCredentials;
}

interface SendSmsResult {
  success: boolean;
  sid?: string;
  error?: string;
}

export async function sendSms(params: SendSmsParams): Promise<SendSmsResult> {
  // Resolve credentials: explicit > env vars
  const accountSid =
    params.credentials?.accountSid?.trim() ||
    process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken =
    params.credentials?.authToken?.trim() ||
    process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber =
    params.credentials?.fromNumber?.trim() ||
    process.env.TWILIO_FROM_NUMBER?.trim() ||
    process.env.TWILIO_PHONE_NUMBER?.trim(); // legacy env var name

  if (!accountSid || !authToken || !fromNumber) {
    console.warn(
      "[sendSms] Twilio credentials not configured. " +
        "Set them in Settings → Integrations → Twilio SMS, or via TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER env vars."
    );
    return { success: false, error: "SMS provider not configured" };
  }

  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const body = new URLSearchParams({
      To: params.to,
      From: fromNumber,
      Body: params.body,
    });

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[sendSms] Twilio API error:", response.status, errorText);
      return {
        success: false,
        error: `Twilio error ${response.status}: ${errorText}`,
      };
    }

    const data = (await response.json()) as { sid: string };
    return { success: true, sid: data.sid };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[sendSms] Unexpected error:", message);
    return { success: false, error: message };
  }
}
