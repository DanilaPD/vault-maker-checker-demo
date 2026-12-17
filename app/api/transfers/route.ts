import { NextRequest } from 'next/server';
import { handle, fail, preflight } from '@/lib/handler';
import { CHECKER_EMAIL, notify } from '@/lib/store';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function GET(req: NextRequest) {
  return handle(req, { log: false }, ({ db, session }) => {
    if (!session) return fail(401, 'Not authenticated');
    return { status: 200, body: { ok: true, transfers: [...db.transfers].reverse() } };
  });
}

export async function POST(req: NextRequest) {
  return handle(req, {}, ({ db, body, session }) => {
    if (!session) return fail(401, 'Not authenticated');
    if (session.role !== 'MAKER') return fail(403, 'Only makers can create transfers');
    const beneficiary = String(body.beneficiary ?? '').trim();
    const account = String(body.account_number ?? '').trim();
    const amount = Math.round(Number(body.amount) * 100) / 100;
    const note = String(body.note ?? '').trim();
    if (!beneficiary) return fail(400, 'Beneficiary name is required');
    if (!/^\d{8,12}$/.test(account)) return fail(400, 'Account number must be 8 to 12 digits');
    if (!Number.isFinite(amount) || amount <= 0) return fail(400, 'Amount must be greater than zero');
    if (amount > db.balance) return fail(400, 'Insufficient funds');
    const id = 'TXN-' + db.nextTransfer++;
    const now = new Date().toISOString();
    db.transfers.push({ id, beneficiary, account_number: account, amount, note, status: 'PENDING_APPROVAL',
      created_by: session.email, created_at: now, decided_by: null, decided_at: null, reject_reason: null });
    const amt = '$' + amount.toLocaleString('en-US', { minimumFractionDigits: 2 });
    notify(db, CHECKER_EMAIL, 'PUSH', 'New transfer to approve', `${id} for ${amt} to ${beneficiary} is waiting for your approval.`);
    notify(db, CHECKER_EMAIL, 'EMAIL', `Approval needed: ${id}`, `Maker submitted ${id} (${amt} to ${beneficiary}).`);
    notify(db, session.email, 'EMAIL', `Transfer ${id} submitted`, `Your transfer of ${amt} to ${beneficiary} is pending approval.`);
    return { status: 201, body: { ok: true, message: 'Transfer submitted for approval', transfer_id: id, status: 'PENDING_APPROVAL' } };
  });
}
