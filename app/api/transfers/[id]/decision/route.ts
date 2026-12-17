import { NextRequest } from 'next/server';
import { handle, fail, preflight } from '@/lib/handler';
import { notify } from '@/lib/store';
export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(req, {}, ({ db, body, session }) => {
    if (!session) return fail(401, 'Not authenticated');
    if (session.role !== 'CHECKER') return fail(403, 'Only checkers can approve or reject transfers');
    const t = db.transfers.find((x) => x.id === id);
    if (!t) return fail(404, 'Transfer not found');
    if (t.status !== 'PENDING_APPROVAL') return fail(409, 'Transfer already decided');
    const action = String(body.action ?? '').toLowerCase();
    const now = new Date().toISOString();
    const amt = '$' + t.amount.toLocaleString('en-US', { minimumFractionDigits: 2 });
    if (action === 'approve') {
      if (t.amount > db.balance) return fail(400, 'Insufficient funds');
      db.balance = Math.round((db.balance - t.amount) * 100) / 100;
      t.status = 'APPROVED'; t.decided_by = session.email; t.decided_at = now;
      notify(db, t.created_by, 'PUSH', 'Transfer approved', `${t.id} (${amt} to ${t.beneficiary}) was approved.`);
      notify(db, t.created_by, 'SMS', 'Transfer approved', `Vault: ${t.id} for ${amt} was approved and sent.`);
      return { status: 200, body: { ok: true, message: `Transfer ${t.id} approved`, status: t.status, balance: db.balance } };
    }
    if (action === 'reject') {
      const reason = String(body.reason ?? '').trim();
      if (!reason) return fail(400, 'Rejection reason is required');
      t.status = 'REJECTED'; t.decided_by = session.email; t.decided_at = now; t.reject_reason = reason;
      notify(db, t.created_by, 'PUSH', 'Transfer rejected', `${t.id} (${amt} to ${t.beneficiary}) was rejected: ${reason}`);
      notify(db, t.created_by, 'EMAIL', `Transfer ${t.id} rejected`, `Reason: ${reason}`);
      return { status: 200, body: { ok: true, message: `Transfer ${t.id} rejected`, status: t.status } };
    }
    return fail(400, 'Action must be approve or reject');
  });
}
