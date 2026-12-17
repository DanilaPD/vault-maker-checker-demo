import { NextRequest, NextResponse } from 'next/server';
import { Db, LogEntry, Session, readDb, writeDb } from './store';
import { sendMail } from './mail';
import { sendSms } from './sms';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-app, x-device',
};

export function preflight() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function respond(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store, max-age=0' } });
}

export interface Ctx {
  db: Db;
  body: Record<string, unknown>;
  url: URL;
  session: (Session & { token: string }) | null;
}
export interface Result { status: number; body: unknown }

function redact(o: Record<string, unknown>): string {
  const c: Record<string, unknown> = { ...o };
  if ('password' in c) c.password = '***';
  return JSON.stringify(c).slice(0, 400);
}

// Wraps an API handler: loads the shared DB, resolves the session, records every call
// (app, device, request, response) in the transaction log, and saves.
export async function handle(
  req: NextRequest,
  opts: { log?: boolean; save?: boolean },
  fn: (ctx: Ctx) => Promise<Result> | Result,
) {
  const db = await readDb();
  let body: Record<string, unknown> = {};
  if (req.method !== 'GET') {
    try { body = (await req.json()) as Record<string, unknown>; } catch { body = {}; }
  }
  const url = new URL(req.url);
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const s = token ? db.sessions[token] : undefined;
  const session = s ? { ...s, token } : null;
  const firstNew = db.nextNotification;
  const result = await fn({ db, body, url, session });
  // Real e-mail copies (only if SMTP is configured and the user gave a notification e-mail at login)
  const targets = db.notifyEmails || {};
  const phones = db.notifyPhones || {};
  for (const n of db.notifications.filter((x) => x.id >= firstNew)) {
    if (n.channel === 'SMS' && phones[n.to]) await sendSms(phones[n.to], n.body);
    const to = targets[n.to];
    if (to && (n.channel === 'EMAIL' || (n.channel === 'SMS' && n.title === 'Verification code'))) {
      await sendMail(to, n.channel === 'SMS' ? 'Your Vault verification code' : n.title, n.body);
    }
  }
  if (opts.log !== false) {
    const ua = (req.headers.get('x-device') || req.headers.get('user-agent') || 'unknown').slice(0, 120);
    const entry: LogEntry = {
      id: db.nextLog++, ts: new Date().toISOString(), app: req.headers.get('x-app') || 'external',
      device: ua, method: req.method, path: url.pathname + url.search, status: result.status,
      request: req.method === 'GET' ? '' : redact(body), response: JSON.stringify(result.body).slice(0, 400),
    };
    db.logs.push(entry);
  }
  if (opts.log !== false || opts.save) await writeDb(db);
  return respond(result.body, result.status);
}

export const fail = (status: number, error: string): Result => ({ status, body: { ok: false, error } });
