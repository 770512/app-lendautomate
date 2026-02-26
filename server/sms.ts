/**
 * SMS helper — sends messages via the Twilio REST API.
 * Credentials are stored per-tenant in tenantSettings and passed in at call time.
 * No Twilio SDK is required; we use the native fetch API.
 */

export interface TwilioCredentials {
  accountSid: string;
  authToken: string;
  fromNumber: string;
}

export interface SendSmsResult {
  success: boolean;
  sid?: string;
  error?: string;
}

/**
 * Send an SMS message via Twilio REST API.
 * Returns { success: true, sid } on success or { success: false, error } on failure.
 */
export async function sendSms(
  creds: TwilioCredentials,
  to: string,
  body: string,
): Promise<SendSmsResult> {
  const { accountSid, authToken, fromNumber } = creds;
  if (!accountSid || !authToken || !fromNumber) {
    return { success: false, error: "Twilio credentials are not configured." };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const params = new URLSearchParams({ To: to, From: fromNumber, Body: body });

  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      },
      body: params.toString(),
    });

    const json = (await resp.json()) as { sid?: string; message?: string; code?: number };

    if (!resp.ok) {
      return { success: false, error: json.message ?? `Twilio error ${resp.status}` };
    }
    return { success: true, sid: json.sid };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown network error";
    return { success: false, error: msg };
  }
}

/**
 * Format a 6-digit OTP code as a branded SMS body.
 * e.g. "Your Acme Lending login code: 847 291 (expires in 10 min)"
 */
export function formatOtpSms(code: string, companyName: string): string {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return `Your ${companyName} login code: ${spaced} (expires in 10 min). Do not share this code.`;
}
