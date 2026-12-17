'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

interface Msg { id: number; channel: string; title: string; body: string; created_at: string }

function Portal() {
  const params = useSearchParams();
  const user = params.get('user') || 'maker';
  const [code, setCode] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  useEffect(() => {
    let on = true;
    const load = async () => {
      const r = await fetch(`/api/portal?user=${encodeURIComponent(user)}`, { cache: 'no-store' });
      const d = await r.json();
      if (on) { setCode(d.latest_code); setMsgs(d.messages || []); }
    };
    load();
    const t = setInterval(load, 3000);
    return () => { on = false; clearInterval(t); };
  }, [user]);
  return (
    <div className="phone">
      <div className="topbar"><span className="brand">SMS Gateway Portal</span><span className="chip">EXTERNAL</span></div>
      <div className="body">
        <h1>Messages for {user}</h1>
        <p className="sub">Simulated external SMS and webmail portal.</p>
        <div className="card">
          <div className="muted">Latest verification code</div>
          <div className="code" id="latest-code" data-testid="latest-code" style={code ? undefined : { fontSize: 20, letterSpacing: 0 }}>{code ?? 'No code requested'}</div>
        </div>
        <h2>SMS and Email</h2>
        {msgs.length === 0 && <p className="muted">No messages yet</p>}
        {msgs.map((m) => (
          <div className="card" key={m.id}><div><span className="ch">{m.channel}</span><b>{m.title}</b></div><div className="muted" style={{ marginTop: 6 }}>{m.body}</div></div>
        ))}
      </div>
    </div>
  );
}
export default function Page() { return (<Suspense fallback={null}><Portal /></Suspense>); }
