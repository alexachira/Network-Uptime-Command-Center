import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'network-uptime-command-center-v1';
const seedDevices = [
  { id: crypto.randomUUID(), name: 'Nairobi Core Router', type: 'Router', ip: '10.10.0.1', vlan: 'Core', uptime: 99.94, latency: 18, packetLoss: 0.1, status: 'online' },
  { id: crypto.randomUUID(), name: 'Warehouse Switch A', type: 'Switch', ip: '10.10.5.2', vlan: 'Ops', uptime: 98.72, latency: 33, packetLoss: 0.7, status: 'online' },
  { id: crypto.randomUUID(), name: 'Guest WiFi AP 03', type: 'Wireless AP', ip: '10.10.12.33', vlan: 'Guest', uptime: 96.1, latency: 78, packetLoss: 2.3, status: 'degraded' },
  { id: crypto.randomUUID(), name: 'Booking API Gateway', type: 'Server', ip: '10.10.20.9', vlan: 'Apps', uptime: 99.31, latency: 27, packetLoss: 0.2, status: 'online' }
];
function deviceHealth(device) {
  if (device.status === 'offline' || device.packetLoss > 4 || device.latency > 150) return 'bad';
  if (device.status === 'degraded' || device.packetLoss > 1 || device.latency > 65) return 'warn';
  return 'good';
}
function statusText(health) { return health === 'bad' ? 'Critical' : health === 'warn' ? 'Degraded' : 'Online'; }
function simulate(device) {
  const jitter = Math.round((Math.random() - .45) * 18);
  const lossJitter = (Math.random() - .45) * .65;
  const latency = Math.max(4, device.latency + jitter);
  const packetLoss = Math.max(0, Math.round((device.packetLoss + lossJitter) * 10) / 10);
  const outage = Math.random() < .035;
  const status = outage ? 'offline' : latency > 80 || packetLoss > 1.2 ? 'degraded' : 'online';
  const uptime = Math.min(99.99, Math.max(90, device.uptime + (status === 'online' ? .01 : -.09)));
  return { ...device, latency, packetLoss, status, uptime: Math.round(uptime * 100) / 100 };
}
function Gauge({ value }) {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  return <svg viewBox="0 0 180 180" role="img" aria-label="SLA gauge"><circle cx="90" cy="90" r={radius} stroke="rgba(148,163,184,.18)" strokeWidth="18" fill="none"/><circle cx="90" cy="90" r={radius} stroke="#38bdf8" strokeWidth="18" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" fill="none" transform="rotate(-90 90 90)"/><text x="90" y="96" textAnchor="middle" fill="#e5eefc" fontSize="28" fontWeight="900">{value}%</text></svg>;
}

function App() {
  const [devices, setDevices] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || seedDevices; } catch { return seedDevices; }
  });
  const [logs, setLogs] = useState([{ id: crypto.randomUUID(), time: new Date().toLocaleTimeString(), message: 'Monitoring service started.', severity: 'good' }]);
  const [polling, setPolling] = useState(true);
  const [form, setForm] = useState({ name: '', type: 'Router', ip: '', vlan: 'Core' });

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(devices)), [devices]);
  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(() => {
      setDevices(current => current.map(device => {
        const next = simulate(device);
        if (deviceHealth(next) !== deviceHealth(device)) {
          setLogs(logs => [{ id: crypto.randomUUID(), time: new Date().toLocaleTimeString(), message: `${next.name} changed to ${statusText(deviceHealth(next))}. Latency ${next.latency}ms, loss ${next.packetLoss}%`, severity: deviceHealth(next) }, ...logs].slice(0, 30));
        }
        return next;
      }));
    }, 2500);
    return () => clearInterval(timer);
  }, [polling]);

  const stats = useMemo(() => {
    const avgSla = Math.round(devices.reduce((sum, d) => sum + d.uptime, 0) / devices.length * 100) / 100;
    const critical = devices.filter(d => deviceHealth(d) === 'bad').length;
    const degraded = devices.filter(d => deviceHealth(d) === 'warn').length;
    const avgLatency = Math.round(devices.reduce((sum, d) => sum + d.latency, 0) / devices.length);
    return { avgSla, critical, degraded, avgLatency };
  }, [devices]);

  function addDevice(event) {
    event.preventDefault();
    setDevices([{ ...form, id: crypto.randomUUID(), uptime: 99.8, latency: 20, packetLoss: 0, status: 'online' }, ...devices]);
    setForm({ name: '', type: 'Router', ip: '', vlan: 'Core' });
  }

  function runDiagnostic(device) {
    const health = deviceHealth(device);
    const fix = health === 'bad' ? 'Escalate incident, inspect firewall/VLAN ACLs, and fail over if needed.' : health === 'warn' ? 'Check port errors, wireless interference, and bandwidth saturation.' : 'No action required. Continue monitoring.';
    setLogs([{ id: crypto.randomUUID(), time: new Date().toLocaleTimeString(), message: `Diagnostic for ${device.name}: ${fix}`, severity: health }, ...logs]);
  }

  return <main className="app-shell">
    <section className="hero">
      <div className="hero-card">
        <p className="eyebrow">React + JavaScript Network Project</p>
        <h1>Network Uptime Command Center</h1>
        <p className="lead">A live-simulated NOC dashboard for routers, switches, APs, and servers with polling, incident logs, SLA tracking, packet-loss detection, and diagnostic recommendations.</p>
        <div className="hero-actions"><button className="btn" onClick={() => setPolling(!polling)}>{polling ? 'Pause polling' : 'Resume polling'}</button><button className="btn secondary" onClick={() => { setDevices(seedDevices); setLogs([]); }}>Reset demo</button></div>
      </div>
      <div className="panel"><div className="grid-2"><Gauge value={stats.avgSla} /><div className="metric-grid"><div className="metric"><strong>{stats.avgLatency}ms</strong><span>Average latency</span></div><div className="metric"><strong>{stats.critical}</strong><span>Critical</span></div><div className="metric"><strong>{stats.degraded}</strong><span>Degraded</span></div><div className="metric"><strong>{devices.length}</strong><span>Devices</span></div></div></div></div>
    </section>

    <section className="grid-2">
      <div className="panel">
        <div className="panel-title"><h2>Add monitored device</h2><span className="tag">setInterval simulation</span></div>
        <form onSubmit={addDevice} className="form-row">
          <input required placeholder="Device name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}><option>Router</option><option>Switch</option><option>Wireless AP</option><option>Server</option></select>
          <input required placeholder="IP address" value={form.ip} onChange={e => setForm({ ...form, ip: e.target.value })} />
          <select value={form.vlan} onChange={e => setForm({ ...form, vlan: e.target.value })}><option>Core</option><option>Ops</option><option>Guest</option><option>Apps</option></select>
          <button className="btn">Add device</button>
        </form>
      </div>
      <div className="panel">
        <div className="panel-title"><h2>Trace route preview</h2><span className="tag">Network logic</span></div>
        <div className="path"><span>Client</span>→<span>Access Switch</span>→<span>Core Router</span>→<span>Firewall</span>→<span>Cloud App</span></div>
        <p className="muted">Use this project to show understanding of routing, uptime, incident response, and dashboard engineering.</p>
      </div>
    </section>

    <section className="grid-2">
      <div className="panel">
        <div className="panel-title"><h2>Device status</h2><span className="tag">LAN/WAN monitoring</span></div>
        <div className="grid-2">
          {devices.map(device => {
            const health = deviceHealth(device);
            return <article className="card device" key={device.id}>
              <span className={`dot ${health === 'bad' ? 'bad' : health === 'warn' ? 'warn' : ''}`} />
              <div><h3>{device.name}</h3><p className="muted">{device.type} • {device.ip} • VLAN {device.vlan}</p><p>{device.latency}ms latency • {device.packetLoss}% packet loss • {device.uptime}% uptime</p></div>
              <button className="btn secondary" onClick={() => runDiagnostic(device)}>Diagnose</button>
            </article>;
          })}
        </div>
      </div>
      <div className="panel log">
        <div className="panel-title"><h2>Incident log</h2><span className="tag">Auto generated</span></div>
        {logs.map(log => <div className="log-entry" key={log.id}><span className={`status ${log.severity}`}>{log.time}</span><p>{log.message}</p></div>)}
      </div>
    </section>
    <p className="footer">Built to demonstrate React effects, timers, diagnostics, derived state, and networking knowledge.</p>
  </main>;
}

export default App;
