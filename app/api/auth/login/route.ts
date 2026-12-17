import { NextRequest } from 'next/server';
import { handle, fail, preflight } from '@/lib/handler';
import { notify } from '@/lib/store';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function POST(req: NextRequest) {
  return handle(req, {}, ({ db, body }) => {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const app = String(body.app ?? '').toUpperCase();
    const user = db.users.find((u) => u.email === email && u.password === password);
    if (!user) return fail(401, 'Invalid email or password');
    if (app === 'MAKER' && user.role !== 'MAKER') return fail(403, 'This account is not authorized for the Maker app');
    if (app === 'CHECKER' && user.role !== 'CHECKER') return fail(403, 'This account is not authorized for the Checker app');
    const notify_email = String(body.notify_email ?? '').trim();
    db.notifyEmails = db.notifyEmails || {};
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notify_email)) db.notifyEmails[email] = notify_email;
    else delete db.notifyEmails[email];
    const notify_phone = String(body.notify_phone ?? '').replace(/[\s()-]/g, '');
    db.notifyPhones = db.notifyPhones || {};
    if (/^\+\d{8,15}$/.test(notify_phone)) db.notifyPhones[email] = notify_phone;
    else delete db.notifyPhones[email];
    const code = String(Math.floor(100000 + Math.random() * 900000));
    db.otps = db.otps.filter((o) => o.email !== email);
    db.otps.push({ email, code, created_at: new Date().toISOString() });
    notify(db, email, 'SMS', 'Verification code', `Your Vault verification code is ${code}. Do not share it.`);
    return { status: 200, body: { ok: true, otp_required: true, masked_phone: '+1 *** *** ' + user.phone.slice(-4) } };
  });
}
