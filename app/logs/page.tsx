'use client';
import { useEffect, useState } from 'react';

interface Log { id: number; ts: string; app: string; device: string; method: string; path: string; status: number; request: string; response: string }

export default function Logs() {
  const [logs, setLogs] = useState<Log[]>([]);
  useEffect(() => {
    let on = true;
    const load = async () => {
      const r = await fetch('/api/logs?limit=100', { cache: 'no-store' });
      const d = await r.json();
      if (on) setLogs(d.logs || []);
    };
    load();
    const t = setInterval(load, 3000);
    return () => { on = false; clearInterval(t); };
  }, []);
  return (
    <div className="wide">
      <h1>Transaction and Device Logs</h1>
      <p className="sub">Every request and response between the apps, with the device that sent it.</p>
      {logs.length === 0 && <p className="muted">No log entries yet</p>}
      <table>
        <thead><tr><th>Time</th><th>App</th><th>Device</th><th>Call</th><th>Status</th><th>Request</th><th>Response</th></tr></thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td>{new Date(l.ts).toLocaleTimeString()}</td><td>{l.app}</td><td>{l.device}</td>
              <td>{l.method} {l.path}</td><td>{l.status}</td><td>{l.request}</td><td>{l.response}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
