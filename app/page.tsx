'use client';
import { useState } from 'react';

export default function Home() {
  const [msg, setMsg] = useState('');
  async function reset() {
    const r = await fetch('/api/reset', { method: 'POST' });
    const d = await r.json(); setMsg(d.message);
  }
  return (
    <div className="phone">
      <div className="topbar"><span className="brand">Vault Mobile Demo</span><span className="chip">DEMO</span></div>
      <div className="body">
        <h1>Maker-Checker Demo</h1>
        <p className="sub">Two mobile apps, an external OTP portal and a live transaction log.</p>
        <a className="btnlink" href="/maker">Open Maker App</a>
        <a className="btnlink" href="/checker">Open Checker App</a>
        <a className="btnlink" href="/otp-portal?user=maker" target="_blank">Open External OTP Portal</a>
        <a className="btnlink" href="/logs">Open Transaction and Device Logs</a>
        <h2>Demo credentials</h2>
        <div className="card"><b>Maker</b><br />maker@vaultdemo.com<br />Vlt-Maker-7391!</div>
        <div className="card"><b>Checker</b><br />checker@vaultdemo.com<br />Vlt-Checker-5827!</div>
        <p className="muted">The verification code is random each time. Read it in the External OTP Portal.</p>
        <button type="button" className="secondary" onClick={reset}>Reset Demo Data</button>
        {msg && <div className="success">{msg}</div>}
      </div>
    </div>
  );
}
