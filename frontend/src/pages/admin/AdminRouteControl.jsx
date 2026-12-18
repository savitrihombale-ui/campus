import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Route as RouteIcon, ArrowLeft, RefreshCw, Ban, CheckCircle,
  Navigation2, BellRing, Search
} from 'lucide-react';
import { getLocations } from '../../api/locations';
import { getPathways, getPathwayAlerts, blockPathway, unblockPathway } from '../../api/pathways';
import api from '../../api/axios';
import AdminHospitalMap from '../../components/admin/AdminHospitalMap';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

export default function AdminRouteControl() {
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [floor, setFloor] = useState(1);
  const [selectedPw, setSelectedPw] = useState(null);
  const [closureReason, setClosureReason] = useState('');
  const [searchPw, setSearchPw] = useState('');
  const [fromCode, setFromCode] = useState('F1-ENTRANCE');
  const [toCode, setToCode] = useState('F1-EMERGENCY');
  const [route, setRoute] = useState(null);
  const [prevRoute, setPrevRoute] = useState(null);
  const [lastNotification, setLastNotification] = useState(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToastContext();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, pRes, alRes] = await Promise.all([
        getLocations(),
        getPathways(),
        getPathwayAlerts(),
      ]);
      setLocations(lRes.data);
      const mapped = pRes.data.map(pw => ({
        ...pw,
        from: pw.from?.code || pw.from,
        fromName: pw.from?.name || pw.from,
        fromFloor: pw.from?.floor || 1,
        to: pw.to?.code || pw.to,
        toName: pw.to?.name || pw.to,
        toFloor: pw.to?.floor || 1,
      }));
      setPathways(mapped);
      setAlerts(alRes.data || []);
    } catch {
      showToast('Failed to load pathways and alerts', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const calcRoute = useCallback(async (from, to, keepPrevious = false) => {
    if (!from || !to) return;
    setCalcLoading(true);
    try {
      const res = await api.post('/navigation/astar', { fromCode: from, toCode: to, wheelchair: false });
      if (keepPrevious && route?.found) {
        setPrevRoute(route);
      } else if (!keepPrevious) {
        setPrevRoute(null);
      }
      setRoute(res.data);
      const fls = [...new Set((res.data.pathDetails || []).map(l => l.floor).filter(Boolean))];
      if (fls.length) setFloor(fls[0]);
    } catch {
      showToast('A* route calculation failed', 'error');
    } finally {
      setCalcLoading(false);
    }
  }, [route, showToast]);

  useEffect(() => {
    load().then(() => {
      calcRoute('F1-ENTRANCE', 'F1-EMERGENCY', false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleBlock = async (pw) => {
    try {
      if (pw.blocked) {
        await unblockPathway(pw._id);
        showToast('Pathway reopened — A* routes updated', 'success');
        setLastNotification(null);
      } else {
        const res = await blockPathway(pw._id, closureReason);
        showToast('Pathway blocked — A* recalculated alternative route', 'warning');
        if (res.data?.notification) {
          setLastNotification(res.data.notification);
        }
        setClosureReason('');
      }
      await load();
      setSelectedPw(curr => curr && curr._id === pw._id ? { ...curr, blocked: !pw.blocked } : curr);
      await calcRoute(fromCode, toCode, true);
    } catch {
      showToast('Failed to update pathway status', 'error');
    }
  };

  const floorPws = pathways.filter(pw => {
    const matchesFloor = pw.fromFloor === floor || pw.toFloor === floor;
    if (!matchesFloor) return false;
    if (!searchPw.trim()) return true;
    const q = searchPw.toLowerCase();
    return (pw.fromName || '').toLowerCase().includes(q) || (pw.toName || '').toLowerCase().includes(q) || (pw.type || '').toLowerCase().includes(q);
  });

  const blockedList = pathways.filter(p => p.blocked);

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> Control Hub
          </Link>
          <span className="adv-num-pill">MODULE 03</span>
        </div>
        <div className="adv-header__title"><RouteIcon size={22} /> Smart Route Closure &amp; Alternative Path</div>
        <div className="adv-header__sub">
          Click any pathway on the hospital map or list to block/reopen it — A* automatically reroutes and notifies affected visitors
        </div>
      </div>

      <div className="adv-body">
        {lastNotification && (
          <div className="adv-notice adv-notice--warning" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <BellRing size={18} />
              <div>
                <strong>Visitor Notification Dispatched:</strong> {lastNotification.message}
              </div>
            </div>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setLastNotification(null)}>Dismiss</button>
          </div>
        )}

        {loading ? (
          <div className="loading-container"><div className="spinner" /><p>Loading hospital pathway network…</p></div>
        ) : (
          <div className="adv-split">
            {/* Left Control Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Route Planner for Testing / Detour Verification */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title">🧭 A* Detour Verifier</span>
                </div>
                <div className="adv-card__body">
                  <div className="form-group" style={{ marginBottom: 10 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Start Location</label>
                    <select className="form-select" value={fromCode} onChange={e => setFromCode(e.target.value)}>
                      {[1, 2, 3].map(f => (
                        <optgroup key={f} label={`Floor ${f}`}>
                          {locations.filter(l => l.floor === f && l.type !== 'corridor').map(l => (
                            <option key={l.code} value={l.code}>{l.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 12 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Destination</label>
                    <select className="form-select" value={toCode} onChange={e => setToCode(e.target.value)}>
                      {[1, 2, 3].map(f => (
                        <optgroup key={f} label={`Floor ${f}`}>
                          {locations.filter(l => l.floor === f && l.type !== 'corridor').map(l => (
                            <option key={l.code} value={l.code}>{l.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={calcLoading}
                    onClick={() => calcRoute(fromCode, toCode, false)}
                  >
                    <Navigation2 size={14} /> {calcLoading ? 'Calculating A*…' : 'Calculate Active A* Route'}
                  </button>
                  {route && (
                    <div style={{
                      marginTop: 10, padding: '10px 12px', borderRadius: 10,
                      background: route.found ? '#e8f5e9' : '#ffebee', fontSize: '0.82rem',
                    }}>
                      {route.found ? (
                        <div style={{ color: '#1b5e20', fontWeight: 700 }}>
                          ✅ Active Route: {route.totalDistance}m · {route.estimatedTime} min
                          {prevRoute?.found && prevRoute.totalDistance !== route.totalDistance && (
                            <div style={{ fontSize: '0.74rem', marginTop: 3, color: '#0d47a1' }}>
                              Rerouted from {prevRoute.totalDistance}m (Δ {+(route.totalDistance - prevRoute.totalDistance).toFixed(1)}m)
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ color: '#c62828', fontWeight: 700 }}>🚫 No open path available — all routes blocked.</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Selected Pathway Action Panel */}
              {selectedPw && (
                <div className="adv-card" style={{ marginBottom: 0, border: `2px solid ${selectedPw.blocked ? '#ef9a9a' : '#81c784'}` }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title">Selected Pathway</span>
                    <span className={`badge ${selectedPw.blocked ? 'badge-red' : 'badge-green'}`}>
                      {selectedPw.blocked ? 'BLOCKED' : 'OPEN'}
                    </span>
                  </div>
                  <div className="adv-card__body">
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--navy)', marginBottom: 4 }}>
                      {selectedPw.fromName} ↔ {selectedPw.toName}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#607d8b', marginBottom: 10 }}>
                      {selectedPw.distance}m · {selectedPw.type} · {selectedPw.accessible ? '♿ Accessible' : '🪜 Non-accessible'}
                    </div>
                    {!selectedPw.blocked && (
                      <div className="form-group" style={{ marginBottom: 10 }}>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Closure Reason (for visitor alert)</label>
                        <input
                          className="form-input"
                          style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                          placeholder="e.g. Corridor maintenance / Cleaning"
                          value={closureReason}
                          onChange={e => setClosureReason(e.target.value)}
                        />
                      </div>
                    )}
                    {selectedPw.blocked && selectedPw.blockedReason && (
                      <div style={{ fontSize: '0.76rem', color: '#c62828', marginBottom: 10 }}>
                        <strong>Reason:</strong> {selectedPw.blockedReason}
                      </div>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm ${selectedPw.blocked ? 'btn-success' : 'btn-danger'}`}
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => handleToggleBlock(selectedPw)}
                    >
                      {selectedPw.blocked ? <><CheckCircle size={14} /> Reopen Pathway</> : <><Ban size={14} /> Mark Pathway BLOCKED</>}
                    </button>
                  </div>
                </div>
              )}

              {/* Active Blocked Notices */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title" style={{ color: blockedList.length ? '#c62828' : 'var(--navy)' }}>
                    🚫 Blocked Pathways ({blockedList.length})
                  </span>
                </div>
                <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                  {blockedList.length === 0 ? (
                    <div className="adv-empty" style={{ padding: '16px 12px' }}>
                      <div className="adv-empty__sub">All hospital pathways are currently open.</div>
                    </div>
                  ) : blockedList.map(pw => (
                    <div key={pw._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 14px', borderBottom: '1px solid #f0f4f8', gap: 8 }}>
                      <div style={{ fontSize: '0.78rem' }}>
                        <strong style={{ color: '#c62828' }}>{pw.fromName} ↔ {pw.toName}</strong>
                        {pw.blockedReason && <div style={{ fontSize: '0.71rem', color: '#78909c' }}>{pw.blockedReason}</div>}
                      </div>
                      <button type="button" className="btn btn-sm btn-success" style={{ padding: '4px 9px', fontSize: '0.72rem' }} onClick={() => handleToggleBlock(pw)}>
                        Reopen
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Floor Pathway List */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title">🛤️ Floor {floor} Pathways ({floorPws.length})</span>
                  <button type="button" className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
                </div>
                <div style={{ padding: '8px 12px', borderBottom: '1px solid #f0f4f8' }}>
                  <div className="adv-toolbar__search">
                    <Search size={13} />
                    <input
                      className="form-input"
                      style={{ padding: '6px 10px 6px 30px', fontSize: '0.8rem' }}
                      placeholder="Filter pathways..."
                      value={searchPw}
                      onChange={e => setSearchPw(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                  {floorPws.map(pw => (
                    <div
                      key={pw._id}
                      onClick={() => setSelectedPw(pw)}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '9px 14px', borderBottom: '1px solid #f0f4f8', cursor: 'pointer',
                        background: selectedPw?._id === pw._id ? '#e3f2fd' : pw.blocked ? '#fff5f5' : 'transparent',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.79rem', fontWeight: 700, color: 'var(--navy)' }}>
                          {pw.fromName} ↔ {pw.toName}
                        </div>
                        <div style={{ fontSize: '0.71rem', color: '#78909c' }}>
                          {pw.distance}m · {pw.type}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${pw.blocked ? 'btn-success' : 'btn-danger'}`}
                        style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                        onClick={e => { e.stopPropagation(); handleToggleBlock(pw); }}
                      >
                        {pw.blocked ? 'Reopen' : 'Block'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Map & Active Visitor Alerts */}
            <div>
              <AdminHospitalMap
                title="Pathway Closure & Alternative A* Map (Click a pathway to select)"
                locations={locations}
                pathways={pathways}
                floor={floor}
                onFloorChange={setFloor}
                route={route}
                altRoute={prevRoute}
                selectedFrom={fromCode}
                selectedTo={toCode}
                selectedPathwayId={selectedPw?._id}
                onSelectPathway={(pw) => {
                  const full = pathways.find(p => p._id === pw._id) || pw;
                  setSelectedPw(full);
                }}
                highlightMode="closure"
              />

              {alerts.length > 0 && (
                <div className="adv-card" style={{ marginTop: 16, marginBottom: 0 }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title"><BellRing size={15} color="#e65100" /> Active Visitor Closure Advisories ({alerts.length})</span>
                  </div>
                  <div className="adv-card__body" style={{ padding: 0 }}>
                    <div className="adv-table-wrap">
                      <table className="adv-table">
                        <thead><tr><th>Blocked Corridor</th><th>Floor</th><th>Reason</th><th>Status</th></tr></thead>
                        <tbody>
                          {alerts.map(al => (
                            <tr key={al._id}>
                              <td><strong>{al.fromName} ↔ {al.toName}</strong></td>
                              <td>Floor {al.floor}</td>
                              <td>{al.reason}</td>
                              <td><span className="badge badge-red">Rerouting Active</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {route?.instructions?.length > 0 && (
                <div className="adv-card" style={{ marginTop: 16, marginBottom: 0 }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title">📋 Alternative A* Route Steps</span>
                  </div>
                  <div className="adv-card__body" style={{ maxHeight: 190, overflowY: 'auto', padding: '12px 16px' }}>
                    {route.instructions.map((s, i) => (
                      <div key={i} style={{ padding: '7px 10px', marginBottom: 4, borderRadius: 8, background: i === 0 ? '#e8f5e9' : i === route.instructions.length - 1 ? '#ffebee' : '#f4f8ff', fontSize: '0.82rem', display: 'flex', gap: 8 }}>
                        <span style={{ minWidth: 20, height: 20, borderRadius: '50%', background: '#1565c0', color: 'white', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                        <span>{s}</span>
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
