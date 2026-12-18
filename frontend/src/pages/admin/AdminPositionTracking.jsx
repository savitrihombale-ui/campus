import React, { useState, useEffect } from 'react';
import { Crosshair, RefreshCw, Trash2, Plus } from 'lucide-react';
import { getActivePositions, submitPosition, deleteExpiredPositions } from '../../api/positions';
import { getLocations } from '../../api/locations';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const METHOD_ICON = { qr: '📱', ble: '📡', wifi: '📶', demo: '🧪' };
const FLOOR_NAMES = { 1: 'Ground Floor', 2: 'First Floor', 3: 'Second Floor' };

export default function AdminPositionTracking() {
  const [positions, setPositions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [floor, setFloor]         = useState(1);
  const [demoForm, setDemoForm]   = useState({ visitorId: '', locationCode: '' });
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [posRes, locRes] = await Promise.all([getActivePositions(), getLocations()]);
      setPositions(posRes.data);
      setLocations(locRes.data);
    } catch { showToast('Failed to load position data', 'error'); }
    finally { setLoading(false); }
  };

  const handleCleanup = async () => {
    try {
      const res = await deleteExpiredPositions();
      showToast(`${res.data.deleted} expired positions removed`, 'success');
      load();
    } catch { showToast('Cleanup failed', 'error'); }
  };

  const handleDemoSubmit = async () => {
    if (!demoForm.visitorId || !demoForm.locationCode) {
      showToast('Visitor ID and location are required', 'warning'); return;
    }
    try {
      await submitPosition({ ...demoForm, method: 'demo' });
      showToast('Demo position submitted (expires in 10 min)', 'success');
      setDemoForm({ visitorId: '', locationCode: '' });
      load();
    } catch { showToast('Failed to submit demo position', 'error'); }
  };

  const floorPositions  = positions.filter(p => p.floor === floor);
  const floorLocations  = locations.filter(l => l.floor === floor);

  // Map active positions onto SVG coordinates
  const positionDots = floorPositions.map(p => {
    const loc = floorLocations.find(l => l.code === p.locationCode);
    return loc ? { ...p, x: loc.x, y: loc.y } : null;
  }).filter(Boolean);

  const msToMin = (ms) => Math.max(0, Math.round(ms / 60000));

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__title"><Crosshair size={22} /> Smart Indoor Position Tracking</div>
        <div className="adv-header__sub">Monitor authorized visitor locations via QR scan, BLE, or Wi-Fi positioning</div>
      </div>

      <div className="adv-body">
        {/* Privacy notice */}
        <div className="adv-notice adv-notice--info">
          <span className="adv-notice__icon">🔒</span>
          <span><strong>Privacy Protected:</strong> Only anonymous visitor tokens are stored. No names, photos, or biometric data are collected. Position data automatically expires after 10 minutes. Only administrators can view active positions.</span>
        </div>

        {/* Positioning methods info */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
          {[
            { icon: '📱', title: 'QR Code', desc: 'Available now — visitors scan QR codes posted at room entrances.', status: 'Available', color: '#2e7d32' },
            { icon: '📡', title: 'BLE / Wi-Fi', desc: 'Requires BLE beacons or Wi-Fi positioning hardware in the hospital.', status: 'Requires Hardware', color: '#e65100' },
            { icon: '🛰️', title: 'GPS', desc: 'GPS does not work accurately indoors. Not recommended for hospital navigation.', status: 'Not Recommended', color: '#c62828' },
          ].map((m, i) => (
            <div key={i} className="adv-card" style={{ marginBottom: 0 }}>
              <div className="adv-card__body" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', marginBottom: 8 }}>{m.icon}</div>
                <div style={{ fontWeight: 700, color: 'var(--navy)', marginBottom: 4 }}>{m.title}</div>
                <div style={{ fontSize: '0.82rem', color: '#546e7a', marginBottom: 10 }}>{m.desc}</div>
                <span className="badge" style={{ background: m.color + '20', color: m.color, border: `1px solid ${m.color}40`, borderRadius: 20, padding: '3px 10px', fontSize: '0.75rem', fontWeight: 700 }}>{m.status}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Stats */}
        <div className="adv-stats" style={{ marginBottom: 20 }}>
          {[
            { val: positions.length, label: 'Active Visitors',   color: '#1565c0' },
            { val: positions.filter(p => p.method === 'qr').length,   label: 'Via QR',     color: '#2e7d32' },
            { val: positions.filter(p => p.method === 'demo').length, label: 'Demo/Test',  color: '#6a1b9a' },
            { val: floorPositions.length, label: `Floor ${floor} Active`, color: '#e65100' },
          ].map((s, i) => (
            <div key={i} className="adv-stat" style={{ '--sc': s.color }}>
              <div className="adv-stat__icon"><Crosshair size={18} /></div>
              <div><span className="adv-stat__val">{s.val}</span><span className="adv-stat__label">{s.label}</span></div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20 }}>
          {/* Floor map with position dots */}
          <div className="adv-card" style={{ marginBottom: 0 }}>
            <div className="adv-card__head">
              <span className="adv-card__title">🗺️ Live Floor Map</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3].map(f => (
                  <button key={f} className={`btn btn-sm ${floor === f ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFloor(f)}>
                    Floor {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="adv-card__body" style={{ padding: 0 }}>
              <div className="pos-map-wrap" style={{ background: '#f4f7fb', borderRadius: '0 0 var(--radius-lg) var(--radius-lg)', overflow: 'hidden' }}>
                <svg viewBox="0 0 800 550" style={{ width: '100%', display: 'block' }}>
                  <rect x="10" y="10" width="780" height="530" rx="12" fill="#f4f9ff" stroke="#bbdefb" strokeWidth="1.5" />
                  {/* Render floor locations */}
                  {floorLocations.filter(l => l.type !== 'corridor').map(loc => (
                    <g key={loc.code}>
                      <rect x={loc.x - 35} y={loc.y - 20} width="70" height="40" rx="6"
                        fill="rgba(21,101,192,0.07)" stroke="rgba(21,101,192,0.2)" strokeWidth="1" />
                      <text x={loc.x} y={loc.y + 4} textAnchor="middle" fontSize="8" fill="#1565c0" fontWeight="600">
                        {loc.name.length > 12 ? loc.name.slice(0, 11) + '…' : loc.name}
                      </text>
                    </g>
                  ))}
                  {/* Position dots */}
                  {positionDots.map((p, i) => (
                    <g key={i}>
                      <circle cx={p.x} cy={p.y} r="10" fill="#1565c0" stroke="white" strokeWidth="2" opacity="0.85">
                        <animate attributeName="r" values="8;12;8" dur="2s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.9;0.5;0.9" dur="2s" repeatCount="indefinite" />
                      </circle>
                      <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="8" fill="white" fontWeight="700">👤</text>
                    </g>
                  ))}
                </svg>
                {floorPositions.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '12px', background: 'rgba(255,255,255,0.8)', fontSize: '0.82rem', color: '#90a4ae' }}>
                    No active visitors on {FLOOR_NAMES[floor]}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Active positions table */}
            <div className="adv-card" style={{ marginBottom: 0, flex: 1 }}>
              <div className="adv-card__head">
                <span className="adv-card__title">📍 Active Visitors</span>
                <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
              </div>
              <div className="adv-card__body" style={{ padding: 0, maxHeight: 260, overflowY: 'auto' }}>
                {loading ? <div style={{ padding: 16 }}><div className="spinner" /></div>
                : positions.length === 0 ? (
                  <div className="adv-empty" style={{ padding: 20 }}>
                    <div className="adv-empty__sub">No active position data.<br />Visitors can share their position by scanning location QR codes.</div>
                  </div>
                ) : positions.map((p, i) => (
                  <div key={i} style={{ padding: '10px 14px', borderBottom: '1px solid #f0f4f8', fontSize: '0.82rem' }}>
                    <div style={{ fontWeight: 700, color: 'var(--navy)', marginBottom: 2 }}>
                      {METHOD_ICON[p.method]} {p.visitorId.slice(0, 12)}…
                    </div>
                    <div style={{ color: '#546e7a' }}>{p.locationCode} · Floor {p.floor}</div>
                    <div style={{ color: '#90a4ae', fontSize: '0.75rem' }}>
                      Expires in {msToMin(new Date(p.expiresAt) - new Date())} min
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Demo submit */}
            <div className="adv-card" style={{ marginBottom: 0 }}>
              <div className="adv-card__head"><span className="adv-card__title">🧪 Demo Position Entry</span></div>
              <div className="adv-card__body">
                <div className="adv-notice adv-notice--demo" style={{ padding: '8px 10px', marginBottom: 12 }}>
                  <span>Simulates a visitor scanning a QR code at a room entrance.</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Visitor Token (anonymous ID)</label>
                  <input className="form-input" value={demoForm.visitorId}
                    onChange={e => setDemoForm(f => ({ ...f, visitorId: e.target.value }))}
                    placeholder="e.g. VISITOR-001" />
                </div>
                <div className="form-group">
                  <label className="form-label">Location</label>
                  <select className="form-select" value={demoForm.locationCode}
                    onChange={e => setDemoForm(f => ({ ...f, locationCode: e.target.value }))}>
                    <option value="">— Select room —</option>
                    {locations.filter(l => l.type !== 'corridor').map(l => (
                      <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-primary btn-sm" style={{ flex: 1, justifyContent: 'center' }} onClick={handleDemoSubmit}>Submit Demo Position</button>
                  <button className="btn btn-outline btn-sm" onClick={handleCleanup} title="Delete all expired positions">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
