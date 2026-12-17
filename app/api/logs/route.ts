import { NextRequest } from 'next/server';
import { handle, preflight } from '@/lib/handler';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function GET(req: NextRequest) {
  return handle(req, { log: false }, ({ db, url }) => {
    const limit = Math.min(Number(url.searchParams.get('limit')) || 100, 300);
    return { status: 200, body: { ok: true, count: db.logs.length, logs: [...db.logs].reverse().slice(0, limit) } };
  });
}
