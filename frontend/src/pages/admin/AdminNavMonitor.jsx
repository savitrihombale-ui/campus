import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Navigation2, ArrowLeft, RefreshCw, Radio, Accessibility, Layers, Play } from 'lucide-react';
import { getLocations } from '../../api/locations';
import { getPathways } from '../../api/pathways';
import { getActivity } from '../../api/admin';
import { getActivePositions } from '../../api/positions';
import api from '../../api/axios';
import AdminHospitalMap from '../../components/admin/AdminHospitalMap';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

export default function AdminNavMonitor() {
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [selected, setSelected] = useState(null);
  const [floor, setFloor] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [customFrom, setCustomFrom] = useState('F1-ENTRANCE');
  const [customTo, setCustomTo] = useState('F3-ICU');
  const [customWheelchair, setCustomWheelchair] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recalc, setRecalc] = useState(false);
  const { showToast } = useToastContext();

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [lRes, pRes, posRes, aRes] = await Promise.all([
        getLocations(),
        getPathways(),
        getActivePositions(),
        getActivity(),
      ]);
      setLocations(lRes.data);
      setPathways(pRes.data.map(pw => ({
        ...pw,
        from: pw.from?.code || pw.from,
        to: pw.to?.code || pw.to,
      })));
      setActiveSessions(posRes.data || []);
      setActivity(aRes.data.slice(0, 25));
    } catch {
      if (!silent) showToast('Failed to load live navigation telemetry', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => load(true), 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, load]);

  const locName = (code) => locations.find(l => l.code === code)?.name || code;
  const locFloor = (code) => locations.find(l => l.code === code)?.floor || 1;

  const inspectRoute = async ({ fromCode, toCode, wheelchair = false, progress = null, visitorId = null }) => {
    if (!fromCode || !toCode) return;
    setRecalc(true);
    try {
      const res = await api.post('/navigation/astar', { fromCode, toCode, wheelchair });
      const pathDetails = res.data.pathDetails || [];
      const floorNums = [...new Set(pathDetails.map(l => l.floor).filter(Boolean))];
      setSelected({
        from: locName(fromCode),
        to: locName(toCode),
        fromCode,
        toCode,
        startFloor: locFloor(fromCode),
        destFloor: locFloor(toCode),
        path: res.data.path || [],
        pathDetails,
        distance: res.data.totalDistance,
        time: res.data.estimatedTime,
        instructions: res.data.instructions || [],
        wheelchair: Boolean(wheelchair),
        floors: floorNums,
        found: res.data.found,
        progress,
        visitorId,
      });
      if (floorNums.length > 0) setFloor(floorNums[0]);
    } catch {
      showToast('Could not calculate A* route', 'error');
    } finally {
      setRecalc(false);
    }
  };

  // Floor-wise navigation activity summary across recorded NavigationHistory + active sessions
  const floorActivity = [1, 2, 3].map(f => {
    const historyCount = activity.filter(a => {
      const ff = locFloor(a.fromCode);
      const tf = locFloor(a.toCode);
      return ff === f || tf === f || (a.floors || []).includes(f);
    }).length;
    const liveCount = activeSessions.filter(s => s.floor === f).length;
    return { floor: f, historyCount, liveCount };
  });

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> Control Hub
          </Link>
          <span className="adv-num-pill">MODULE 02</span>
        </div>
        <div className="adv-header__title"><Navigation2 size={22} /> Live A* Navigation &amp; Path Monitoring</div>
        <div className="adv-header__sub">
          Monitor active visitor sessions, start/destination floors, real A* calculated paths, and standard vs wheelchair-friendly routes
        </div>
      </div>

      <div className="adv-body">
        {/* Top Floor-wise Activity & Live Controls */}
        <div className="adv-stats">
          <div className="adv-stat" style={{ '--sc': '#1565c0' }}>
            <div className="adv-stat__icon"><Radio size={18} /></div>
            <div>
              <span className="adv-stat__val">{activeSessions.length}</span>
              <span className="adv-stat__label">Active Sessions</span>
            </div>
          </div>
          {floorActivity.map(fa => (
            <div key={fa.floor} className="adv-stat" style={{ '--sc': '#0277bd' }}>
              <div className="adv-stat__icon"><Layers size={18} /></div>
              <div>
                <span className="adv-stat__val">{fa.historyCount} <small style={{ fontSize: '0.78rem', color: '#2e7d32' }}>+{fa.liveCount} live</small></span>
                <span className="adv-stat__label">Floor {fa.floor} Activity</span>
              </div>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="loading-container"><div className="spinner" /><p>Loading A* navigation monitor…</p></div>
        ) : (
          <div className="adv-split">
            {/* Left Column: Active Sessions + Route Inspector + History */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Live Active Visitor Sessions */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title"><Radio size={15} color="#2e7d32" /> Active Visitor Sessions ({activeSessions.length})</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${autoRefresh ? 'btn-success' : 'btn-outline'}`}
                      style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                      onClick={() => setAutoRefresh(a => !a)}
                    >
                      {autoRefresh ? 'Live 10s' : 'Paused'}
                    </button>
                    <button type="button" className="btn btn-sm btn-outline" style={{ padding: '4px 8px' }} onClick={() => load()}>
                      <RefreshCw size={13} />
                    </button>
                  </div>
                </div>
                <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                  {activeSessions.length === 0 ? (
                    <div className="adv-empty" style={{ padding: '20px 14px' }}>
                      <div className="adv-empty__sub">No active visitor position pings in the last 10 minutes.</div>
                    </div>
                  ) : (
                    activeSessions.map(s => (
                      <div
                        key={s._id || s.visitorId}
                        onClick={() => {
                          if (s.toCode) {
                            inspectRoute({
                              fromCode: s.locationCode,
                              toCode: s.toCode,
                              wheelchair: s.wheelchair,
                              progress: s.progress,
                              visitorId: s.visitorId,
                            });
                          } else {
                            setFloor(s.floor);
                          }
                        }}
                        style={{
                          padding: '10px 14px',
                          borderBottom: '1px solid #f0f4f8',
                          cursor: 'pointer',
                          background: selected?.visitorId === s.visitorId ? '#e3f2fd' : 'transparent',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700, color: 'var(--navy)' }}>
                          <span>Visitor {s.visitorId}</span>
                          <span className="badge badge-blue" style={{ fontSize: '0.68rem' }}>Floor {s.floor} · {s.method?.toUpperCase()}</span>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#546e7a', marginTop: 3 }}>
                          Current: <strong>{locName(s.locationCode)}</strong>
                          {s.toCode && <> → Dest: <strong>{locName(s.toCode)}</strong> (F{locFloor(s.toCode)})</>}
                        </div>
                        {s.toCode && (
                          <div style={{ marginTop: 6 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#1565c0', fontWeight: 700, marginBottom: 2 }}>
                              <span>{s.wheelchair ? '♿ Wheelchair' : '🚶 Standard'}</span>
                              <span>{s.progress ?? 0}% progress</span>
                            </div>
                            <div style={{ height: 6, background: '#e3f2fd', borderRadius: 999, overflow: 'hidden' }}>
                              <div style={{ width: `${s.progress ?? 0}%`, height: '100%', background: s.wheelchair ? '#2e7d32' : '#1565c0' }} />
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* A* Route Inspector (Normal vs Wheelchair color preview) */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title"><Play size={15} /> Inspect A* Path</span>
                </div>
                <div className="adv-card__body">
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Start Location</label>
                    <select className="form-select" value={customFrom} onChange={e => setCustomFrom(e.target.value)}>
                      {[1, 2, 3].map(f => (
                        <optgroup key={f} label={`Floor ${f}`}>
                          {locations.filter(l => l.floor === f && l.type !== 'corridor').map(l => (
                            <option key={l.code} value={l.code}>{l.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Destination</label>
                    <select className="form-select" value={customTo} onChange={e => setCustomTo(e.target.value)}>
                      {[1, 2, 3].map(f => (
                        <optgroup key={f} label={`Floor ${f}`}>
                          {locations.filter(l => l.floor === f && l.type !== 'corridor').map(l => (
                            <option key={l.code} value={l.code}>{l.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <label className="toggle-switch" style={{ marginBottom: 12, fontSize: '0.82rem' }}>
                    <input type="checkbox" checked={customWheelchair} onChange={e => setCustomWheelchair(e.target.checked)} />
                    <span className="toggle-track" />
                    <span><Accessibility size={14} style={{ verticalAlign: 'middle' }} /> Wheelchair-Friendly Route (Green)</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={recalc}
                    onClick={() => inspectRoute({ fromCode: customFrom, toCode: customTo, wheelchair: customWheelchair })}
                  >
                    {recalc ? 'Calculating A*…' : 'Visualize Live A* Path'}
                  </button>
                </div>
              </div>

              {/* Recent Recorded Routes */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title">🕐 Recent A* Sessions ({activity.length})</span>
                </div>
                <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                  {activity.length === 0 ? (
                    <div className="adv-empty"><div className="adv-empty__sub">No navigation history recorded yet</div></div>
                  ) : activity.map((a, i) => {
                    const active = selected?.fromCode === a.fromCode && selected?.toCode === a.toCode && selected?.wheelchair === Boolean(a.wheelchair);
                    return (
                      <div
                        key={a._id || i}
                        onClick={() => inspectRoute({ fromCode: a.fromCode, toCode: a.toCode, wheelchair: a.wheelchair })}
                        style={{
                          padding: '11px 14px',
                          borderBottom: '1px solid #f0f4f8',
                          cursor: 'pointer',
                          background: active ? '#e3f2fd' : 'transparent',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--navy)' }}>
                            {a.fromName || a.fromCode} (F{locFloor(a.fromCode)})
                          </span>
                          <span className={`badge ${a.wheelchair ? 'badge-green' : 'badge-blue'}`} style={{ fontSize: '0.68rem' }}>
                            {a.wheelchair ? '♿ Wheelchair' : '🚶 Normal'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#1565c0', fontWeight: 600 }}>
                          → {a.toName || a.toCode} (F{locFloor(a.toCode)})
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#78909c', marginTop: 3 }}>
                          📏 {a.distance}m · ⏱ {a.duration} min · {new Date(a.createdAt).toLocaleTimeString()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Map & Route Details */}
            <div>
              {selected && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', marginBottom: 14,
                  background: selected.wheelchair
                    ? 'linear-gradient(135deg, #1b5e20, #2e7d32)'
                    : 'linear-gradient(135deg, #0a2347, #1565c0)',
                  borderRadius: 14, color: 'white', flexWrap: 'wrap',
                  boxShadow: '0 6px 20px rgba(10, 22, 40, 0.16)',
                }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.8, textTransform: 'uppercase', fontWeight: 700 }}>
                      {selected.wheelchair ? '♿ Wheelchair-Friendly A* Path' : '🚶 Standard A* Path'}
                      {selected.visitorId && ` · Visitor ${selected.visitorId}`}
                    </div>
                    <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>
                      {selected.from} (Floor {selected.startFloor}) → {selected.to} (Floor {selected.destFloor})
                    </div>
                  </div>
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: 14, alignItems: 'center', fontSize: '0.84rem', fontWeight: 700 }}>
                    <span>📏 {selected.distance}m</span>
                    <span>⏱ {selected.time} min</span>
                    <span>🏢 Floors: {selected.floors.join(' → ') || floor}</span>
                    {selected.progress !== null && <span>📍 {selected.progress}%</span>}
                  </div>
                </div>
              )}

              <AdminHospitalMap
                title="Live A* Path Monitor"
                locations={locations}
                pathways={pathways}
                floor={floor}
                onFloorChange={setFloor}
                route={selected}
                selectedFrom={selected?.fromCode}
                selectedTo={selected?.toCode}
                activeVisitors={activeSessions}
                highlightMode="default"
              />

              {/* Route mode legend helper */}
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 10, fontSize: '0.78rem', color: '#546e7a', fontWeight: 600 }}>
                <span>🔵 Normal Route: Medical Blue (#1565c0)</span>
                <span>🟢 Wheelchair Route: Emerald Green (#2e7d32)</span>
                <span>📍 Select any active session or history item to inspect its real A* path across floors.</span>
              </div>

              {selected?.instructions?.length > 0 && (
                <div className="adv-card" style={{ marginTop: 16, marginBottom: 0 }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title">📋 A* Turn-by-Turn Instructions</span>
                    <span className="badge badge-blue">{selected.path.length} waypoints</span>
                  </div>
                  <div className="adv-card__body" style={{ maxHeight: 220, overflowY: 'auto', padding: '12px 16px' }}>
                    {selected.instructions.map((step, i) => (
                      <div key={i} style={{
                        display: 'flex', gap: 10, padding: '8px 10px', marginBottom: 5,
                        borderRadius: 10,
                        background: i === 0 ? '#e8f5e9' : i === selected.instructions.length - 1 ? '#ffebee' : '#f4f8ff',
                        fontSize: '0.84rem', color: 'var(--navy)',
                      }}>
                        <span style={{
                          minWidth: 22, height: 22, borderRadius: '50%',
                          background: selected.wheelchair ? '#2e7d32' : '#1565c0',
                          color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.7rem', fontWeight: 700, flexShrink: 0,
                        }}>
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
