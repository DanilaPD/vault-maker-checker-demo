import { promises as fs } from 'fs';
import { Redis } from '@upstash/redis';

export type Role = 'MAKER' | 'CHECKER';
export interface User { email: string; password: string; name: string; phone: string; role: Role }
export type TransferStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
export interface Transfer {
  id: string; beneficiary: string; account_number: string; amount: number; note: string;
  status: TransferStatus; created_by: string; created_at: string;
  decided_by: string | null; decided_at: string | null; reject_reason: string | null;
}
export type Channel = 'SMS' | 'PUSH' | 'EMAIL';
export interface Notification { id: number; to: string; channel: Channel; title: string; body: string; created_at: string }
export interface OtpRecord { email: string; code: string; created_at: string }
export interface Session { email: string; role: Role; created_at: string }
export interface LogEntry {
  id: number; ts: string; app: string; device: string; method: string; path: string;
  status: number; request: string; response: string;
}
export interface Db {
  users: User[]; balance: number; transfers: Transfer[]; nextTransfer: number;
  notifications: Notification[]; nextNotification: number; otps: OtpRecord[];
  sessions: Record<string, Session>; logs: LogEntry[]; nextLog: number;
  notifyEmails?: Record<string, string>;
  notifyPhones?: Record<string, string>;
}

export const MAKER_EMAIL = 'maker@vaultdemo.com';
export const CHECKER_EMAIL = 'checker@vaultdemo.com';

export function seedDb(): Db {
  const now = new Date().toISOString();
  return {
    users: [
      { email: MAKER_EMAIL, password: 'Vlt-Maker-7391!', name: 'Alex Morgan', phone: '+1 555 010 0100', role: 'MAKER' },
      { email: CHECKER_EMAIL, password: 'Vlt-Checker-5827!', name: 'Jordan Lee', phone: '+1 555 010 0200', role: 'CHECKER' },
    ],
    balance: 50000,
    transfers: [
      { id: 'TXN-1000', beneficiary: 'Northwind Traders', account_number: '98765432', amount: 2500, note: 'Invoice 8841',
        status: 'APPROVED', created_by: MAKER_EMAIL, created_at: now, decided_by: CHECKER_EMAIL, decided_at: now, reject_reason: null },
      { id: 'TXN-1001', beneficiary: 'Acme Supplies', account_number: '12345678', amount: 1200, note: 'Office supplies',
        status: 'PENDING_APPROVAL', created_by: MAKER_EMAIL, created_at: now, decided_by: null, decided_at: null, reject_reason: null },
    ],
    nextTransfer: 1002,
    notifications: [], nextNotification: 1, otps: [], sessions: {}, logs: [], nextLog: 1, notifyEmails: {}, notifyPhones: {},
  };
}

// Shared storage: Upstash Redis when env vars exist (required on Vercel, /tmp is NOT shared
// between serverless instances). Falls back to /tmp for local development.
const KEY = 'vault:db';
const FILE = '/tmp/vault-db.json';
const hasRedis = !!(
  (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) ||
  (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)
);
let client: Redis | null = null;
function redis(): Redis {
  if (!client) {
    client = new Redis({
      url: (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) as string,
      token: (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN) as string,
    });
  }
  return client;
}

export async function writeDb(db: Db): Promise<void> {
  db.logs = db.logs.slice(-300);
  db.notifications = db.notifications.slice(-200);
  const tokens = Object.keys(db.sessions);
  if (tokens.length > 60) tokens.slice(0, tokens.length - 60).forEach((t) => delete db.sessions[t]);
  if (hasRedis) { await redis().set(KEY, db); return; }
  await fs.writeFile(FILE, JSON.stringify(db), 'utf8');
}

export async function readDb(): Promise<Db> {
  try {
    let db: Db | null = null;
    if (hasRedis) db = (await redis().get<Db>(KEY)) ?? null;
    else db = JSON.parse(await fs.readFile(FILE, 'utf8')) as Db;
    if (db && Array.isArray(db.transfers) && Array.isArray(db.users)) return db;
  } catch { /* missing or corrupt: reseed below */ }
  const fresh = seedDb();
  await writeDb(fresh);
  return fresh;
}

export async function resetDb(): Promise<Db> {
  const fresh = seedDb();
  await writeDb(fresh);
  return fresh;
}

export function notify(db: Db, to: string, channel: Channel, title: string, body: string) {
  db.notifications.push({ id: db.nextNotification++, to, channel, title, body, created_at: new Date().toISOString() });
}
