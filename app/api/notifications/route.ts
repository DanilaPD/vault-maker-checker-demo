import { NextRequest } from 'next/server';
import { handle, fail, preflight } from '@/lib/handler';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function GET(req: NextRequest) {
  return handle(req, { log: false }, ({ db, session }) => {
    if (!session) return fail(401, 'Not authenticated');
    const list = db.notifications.filter((n) => n.to === session.email).reverse();
    return { status: 200, body: { ok: true, notifications: list } };
  });
}
