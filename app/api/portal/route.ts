import { NextRequest } from 'next/server';
import { handle, preflight } from '@/lib/handler';
import { CHECKER_EMAIL, MAKER_EMAIL } from '@/lib/store';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

// External "SMS gateway / webmail" portal data. ?user=maker|checker (or a full e-mail)
export async function GET(req: NextRequest) {
  return handle(req, { log: false }, ({ db, url }) => {
    const u = (url.searchParams.get('user') || 'maker').toLowerCase();
    const email = u === 'checker' ? CHECKER_EMAIL : u === 'maker' ? MAKER_EMAIL : u;
    const messages = db.notifications.filter((n) => n.to === email && n.channel !== 'PUSH').reverse();
    const last = messages.find((m) => m.title === 'Verification code');
    const m = last ? /(\d{6})/.exec(last.body) : null;
    return { status: 200, body: { ok: true, user: email, latest_code: m ? m[1] : null, messages } };
  });
}
