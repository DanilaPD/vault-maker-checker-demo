// Optional real SMS delivery through the user's own Twilio account (no SDK, plain REST call).
// Without TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM the SMS stays simulated.
export const smsEnabled = !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);

export async function sendSms(to: string, body: string): Promise<void> {
  if (!smsEnabled || !to) return;
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID as string;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM as string, Body: body }).toString(),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error('sms failed', res.status, await res.text());
  } catch (e) {
    console.error('sms failed', e);
  }
}
