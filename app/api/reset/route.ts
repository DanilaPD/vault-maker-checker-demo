import { NextRequest } from 'next/server';
import { respond, preflight } from '@/lib/handler';
import { resetDb } from '@/lib/store';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function POST(_req: NextRequest) {
  await resetDb();
  return respond({ ok: true, message: 'Demo data reset' });
}
