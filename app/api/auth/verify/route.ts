import { NextRequest } from 'next/server';
import { handle, fail, preflight } from '@/lib/handler';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function POST(req: NextRequest) {
  return handle(req, {}, ({ db, body }) => {
    const email = String(body.email ?? '').trim().toLowerCase();
    const code = String(body.code ?? '').trim();
    const otp = db.otps.find((o) => o.email === email);
    if (!otp) return fail(400, 'No verification code requested');
    if (otp.code !== code) return fail(401, 'Invalid verification code');
    const user = db.users.find((u) => u.email === email)!;
    db.otps = db.otps.filter((o) => o.email !== email);
    const token = 'tok_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    db.sessions[token] = { email, role: user.role, created_at: new Date().toISOString() };
    return { status: 200, body: { ok: true, token, user: { email, name: user.name, role: user.role } } };
  });
}
