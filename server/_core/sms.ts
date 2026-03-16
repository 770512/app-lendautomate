/**
 * SMS helper — Sprint 6
 *
 * Sends SMS messages via Twilio.
 * Falls back gracefully when credentials are not configured.
 */

interface SendSmsParams {
  to: string;
  body: string;
}

interface SendSmsResult {
  success: boolean;
  sid?: string;
  error?: string;
}

export async function sendSms(params: SendSmsParams): Promise<SendSmsResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_PHONE_NUMBER;

  if (!accountSid || !authToken || !fromNumber) {
    console.warn("[sendSms] Twilio credentials not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER)");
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
        Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[sendSms] Twilio API error:", response.status, errorText);
      return { success: false, error: `Twilio error ${response.status}: ${errorText}` };
    }

    const data = (await response.json()) as { sid: string };
    return { success: true, sid: data.sid };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[sendSms] Unexpected error:", message);
    return { success: false, error: message };
  }
}
