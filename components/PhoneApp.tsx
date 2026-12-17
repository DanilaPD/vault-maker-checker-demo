'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

type Role = 'maker' | 'checker';
interface Transfer { id: string; beneficiary: string; account_number: string; amount: number; note: string; status: string; reject_reason: string | null }
interface Note { id: number; channel: string; title: string; body: string; created_at: string }

const money = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const statusLabel: Record<string, string> = { PENDING_APPROVAL: 'Pending Approval', APPROVED: 'Approved', REJECTED: 'Rejected' };
const statusClass: Record<string, string> = { PENDING_APPROVAL: 'pending', APPROVED: 'approved', REJECTED: 'rejected' };

export default function PhoneApp({ role }: { role: Role }) {
  const title = role === 'maker' ? 'Vault Maker' : 'Vault Checker';
  const [screen, setScreen] = useState<'login' | 'otp' | 'app'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyPhone, setNotifyPhone] = useState('');
  const [code, setCode] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [tab, setTab] = useState<'home' | 'inbox'>('home');
  const [balance, setBalance] = useState<number | null>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [toast, setToast] = useState<Note | null>(null);
  const [form, setForm] = useState({ beneficiary: '', account_number: '', amount: '', note: '' });
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const seen = useRef<number | null>(null);

  const call = useCallback(async (path: string, method = 'GET', body?: unknown, tk?: string) => {
    const device = typeof navigator !== 'undefined'
      ? `${navigator.platform} | ${window.innerWidth}x${window.innerHeight} | ${navigator.userAgent}` : 'server';
    const res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-app': role, 'x-device': device.slice(0, 120),
        ...((tk ?? token) ? { Authorization: 'Bearer ' + (tk ?? token) } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json() };
  }, [role, token]);

  const refresh = useCallback(async (tk?: string) => {
    const [a, t, n] = await Promise.all([call('/api/account', 'GET', undefined, tk), call('/api/transfers', 'GET', undefined, tk), call('/api/notifications', 'GET', undefined, tk)]);
    if (a.status === 401) { setScreen('login'); setToken(''); return; }
    setBalance(a.data.balance); setTransfers(t.data.transfers || []);
    const list: Note[] = n.data.notifications || [];
    setNotes(list);
    const maxId = list.reduce((m, x) => Math.max(m, x.id), 0);
    if (seen.current === null) seen.current = maxId;
    else if (maxId > seen.current) {
      const fresh = list.filter((x) => x.id > (seen.current as number) && x.channel === 'PUSH');
      if (fresh.length) { setToast(fresh[0]); setTimeout(() => setToast(null), 6000); }
      seen.current = maxId;
    }
  }, [call]);

  // Keep the login/OTP step across page navigations (e.g. a test opening the OTP portal in the same tab)
  const hydrated = useRef(false);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('vault_' + role);
      if (raw) {
        const v = JSON.parse(raw);
        setScreen(v.screen); setEmail(v.email || ''); setMaskedPhone(v.maskedPhone || ''); setToken(v.token || ''); setName(v.name || '');
        if (v.screen === 'app' && v.token) refresh(v.token);
      }
    } catch { /* ignore */ }
    hydrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      if (screen === 'login') sessionStorage.removeItem('vault_' + role);
      else sessionStorage.setItem('vault_' + role, JSON.stringify({ screen, email, maskedPhone, token, name }));
    } catch { /* ignore */ }
  }, [screen, email, maskedPhone, token, name, role]);

  useEffect(() => {
    if (screen !== 'app') return;
    const t = setInterval(() => refresh(), 3000);
    return () => clearInterval(t);
  }, [screen, refresh]);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await call('/api/auth/login', 'POST', { email, password, app: role, notify_email: notifyEmail, notify_phone: notifyPhone });
    if (!r.data.ok) { setErr(r.data.error); return; }
    setMaskedPhone(r.data.masked_phone); setScreen('otp');
  }
  async function doVerify(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const r = await call('/api/auth/verify', 'POST', { email, code });
    if (!r.data.ok) { setErr(r.data.error); return; }
    setToken(r.data.token); setName(r.data.user.name); seen.current = null;
    setScreen('app'); setTab('home'); setCode(''); setPassword('');
    await refresh(r.data.token);
  }
  function signOut() { setScreen('login'); setToken(''); setEmail(''); setPassword(''); setMsg(''); setErr(''); setBalance(null); }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setMsg('');
    const r = await call('/api/transfers', 'POST', form);
    if (!r.data.ok) { setErr(r.data.error); return; }
    setMsg(`${r.data.message} (${r.data.transfer_id})`);
    setForm({ beneficiary: '', account_number: '', amount: '', note: '' });
    refresh();
  }
  async function decide(id: string, action: 'approve' | 'reject') {
    setErr(''); setMsg('');
    const r = await call(`/api/transfers/${id}/decision`, 'POST', { action, reason });
    if (!r.data.ok) { setErr(r.data.error); return; }
    setMsg(r.data.message); setRejecting(null); setReason(''); refresh();
  }

  const pending = transfers.filter((t) => t.status === 'PENDING_APPROVAL');
  const history = role === 'checker' ? transfers.filter((t) => t.status !== 'PENDING_APPROVAL') : transfers;

  const Card = (t: Transfer) => (
    <div className="card" key={t.id}>
      <div className="row"><span className="tid">{t.id}</span><span className={`badge ${statusClass[t.status]}`}>{statusLabel[t.status]}</span></div>
      <div style={{ marginTop: 6 }}>{t.beneficiary} · <b>{money(t.amount)}</b></div>
      <div className="muted">Account {t.account_number}{t.note ? ` · ${t.note}` : ''}</div>
      {t.reject_reason && <div className="muted">Reason: {t.reject_reason}</div>}
      {role === 'checker' && t.status === 'PENDING_APPROVAL' && (
        rejecting === t.id ? (
          <div>
            <label htmlFor={`reason-${t.id}`}>Rejection Reason</label>
            <input id={`reason-${t.id}`} value={reason} onChange={(e) => setReason(e.target.value)} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button type="button" className="danger" onClick={() => decide(t.id, 'reject')}>Confirm Reject {t.id}</button>
              <button type="button" className="secondary" onClick={() => { setRejecting(null); setReason(''); }}>Cancel</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" onClick={() => decide(t.id, 'approve')}>Approve {t.id}</button>
            <button type="button" className="secondary" onClick={() => { setRejecting(t.id); setErr(''); setMsg(''); }}>Reject {t.id}</button>
          </div>
        )
      )}
    </div>
  );

  return (
    <div className={`phone ${role}`}>
      <div className="topbar"><span className="brand">{title}</span><span className="chip">{role === 'maker' ? 'MAKER APP' : 'CHECKER APP'}</span></div>
      {toast && (<div className="toast" role="alert"><span className="ch">PUSH</span><b>{toast.title}</b><div className="muted">{toast.body}</div></div>)}

      {screen === 'login' && (
        <form className="body" onSubmit={doLogin}>
          <h1>Welcome to {title}</h1>
          <p className="sub">{role === 'maker' ? 'Create and submit transfer requests.' : 'Review and approve transfer requests.'}</p>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
          <label htmlFor="notifyEmail">Notification Email (optional)</label>
          <input id="notifyEmail" type="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} autoComplete="off" />
          <label htmlFor="notifyPhone">Mobile Number (optional)</label>
          <input id="notifyPhone" type="tel" placeholder="+15551234567" value={notifyPhone} onChange={(e) => setNotifyPhone(e.target.value)} autoComplete="off" />
          <button type="submit">Sign In</button>
          {err && <div className="error">Error: {err}</div>}
        </form>
      )}

      {screen === 'otp' && (
        <form className="body" onSubmit={doVerify}>
          <h1>Verify your identity</h1>
          <p className="sub">Enter the 6-digit code sent by SMS to {maskedPhone}</p>
          <label htmlFor="otp">Verification Code</label>
          <input id="otp" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          <button type="submit">Verify</button>
          {err && <div className="error">Error: {err}</div>}
        </form>
      )}

      {screen === 'app' && (
        <>
          <div className="body">
            {tab === 'home' && (
              <>
                <p className="sub" style={{ marginBottom: 8 }}>Welcome, {name}</p>
                {role === 'maker' && (
                  <div className="balance"><div>Available Balance</div><div className="amt">{balance === null ? '…' : money(balance)}</div></div>
                )}
                {role === 'maker' && (
                  <form onSubmit={submitTransfer}>
                    <h2>New Transfer</h2>
                    <label htmlFor="beneficiary">Beneficiary Name</label>
                    <input id="beneficiary" value={form.beneficiary} onChange={(e) => setForm({ ...form, beneficiary: e.target.value })} />
                    <label htmlFor="account">Account Number</label>
                    <input id="account" inputMode="numeric" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} />
                    <label htmlFor="amount">Amount (USD)</label>
                    <input id="amount" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                    <label htmlFor="note">Note (optional)</label>
                    <input id="note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                    <button type="submit">Submit Transfer for Approval</button>
                  </form>
                )}
                {err && <div className="error">Error: {err}</div>}
                {msg && <div className="success">{msg}</div>}
                {role === 'maker' ? <h2>My Transfers</h2> : <h2>Pending Approvals</h2>}
                {role === 'checker' && pending.length === 0 && <p className="muted">No pending approvals</p>}
                {role === 'checker' ? pending.map(Card) : history.map(Card)}
                {role === 'checker' && (<><h2>History</h2>{history.map(Card)}</>)}
              </>
            )}
            {tab === 'inbox' && (
              <>
                <h1>Inbox</h1>
                <p className="sub">SMS, push and email notifications</p>
                {notes.length === 0 && <p className="muted">No notifications yet</p>}
                {notes.map((n) => (
                  <div className="card" key={n.id}><div><span className="ch">{n.channel}</span><b>{n.title}</b></div><div className="muted" style={{ marginTop: 6 }}>{n.body}</div></div>
                ))}
              </>
            )}
            <button type="button" className="secondary" onClick={signOut}>Sign Out</button>
          </div>
          <div className="tabs">
            <button type="button" className={tab === 'home' ? 'active' : ''} onClick={() => { setTab('home'); setErr(''); setMsg(''); }}>{role === 'maker' ? 'Home' : 'Approvals'}</button>
            <button type="button" className={tab === 'inbox' ? 'active' : ''} onClick={() => setTab('inbox')}>Inbox</button>
          </div>
        </>
      )}
    </div>
  );
}
