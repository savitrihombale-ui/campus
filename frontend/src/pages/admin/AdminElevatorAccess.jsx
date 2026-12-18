import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown, ArrowLeft, RefreshCw, CheckCircle, XCircle,
  Wrench, Accessibility, Navigation2, AlertTriangle, Clock
} from 'lucide-react';
import { getElevators, updateElevator } from '../../api/elevators';
import { getLocations } from '../../api/locations';
import { getPathways, blockPathway, unblockPathway } from '../../api/pathways';
import api from '../../api/axios';
import AdminHospitalMap from '../../components/admin/AdminHospitalMap';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const STATUS_META = {
  working:        { icon: '✅', badge: 'working',        label: 'Available',      border: '#a5d6a7', bg: '#f1f8e9' },
  busy:           { icon: '🟡', badge: 'maintenance',    label: 'Busy',           border: '#ffe082', bg: '#fffde7' },
  out_of_service: { icon: '🚫', badge: 'out_of_service', label: 'Out of Service', border: '#ef9a9a', bg: '#fff5f5' },
  maintenance:    { icon: '🔧', badge: 'maintenance',    label: 'Maintenance',    border: '#ffcc80', bg: '#fff8e1' },
};

export default function AdminElevatorAccess() {
  const [elevators, setElevators] = useState([]);
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [loading, setLoading] = useState(true);
  const [floor, setFloor] = useState(1);
  const [wcRoute, setWcRoute] = useState(null);
  const [fromCode, setFromCode] = useState('F1-ENTRANCE');
  const [toCode, setToCode] = useState('F3-ICU');
  const [calcLoading, setCalcLoading] = useState(false);
  const { showToast } = useToastContext();

  const calcWcRoute = useCallback(async (fCode = fromCode, tCode = toCode) => {
    if (!fCode || !tCode) return;
    setCalcLoading(true);
    try {
      const res = await api.post('/navigation/astar', { fromCode: fCode, toCode: tCode, wheelchair: true });
      setWcRoute(res.data);
      const fls = [...new Set((res.data.pathDetails || []).map(l => l.floor).filter(Boolean))];
      if (fls.length) setFloor(fls[0]);
    } catch {
      showToast('Wheelchair route calculation failed', 'error');
    } finally {
      setCalcLoading(false);
    }
  }, [fromCode, toCode, showToast]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, lRes, pRes] = await Promise.all([
        getElevators(),
        getLocations(),
        getPathways(),
      ]);
      setElevators(eRes.data);
      setLocations(lRes.data);
      setPathways(pRes.data.map(pw => ({
        ...pw,
        from: pw.from?.code || pw.from,
        fromName: pw.from?.name || pw.from,
        to: pw.to?.code || pw.to,
        toName: pw.to?.name || pw.to,
      })));
    } catch {
      showToast('Failed to load elevator & accessibility data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load().then(() => calcWcRoute('F1-ENTRANCE', 'F3-ICU'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setStatus = async (id, status) => {
    try {
      await updateElevator(id, { status });
      const label = STATUS_META[status]?.label || status;
      showToast(`Elevator marked ${label} — recalculating wheelchair A* routes`, status === 'working' || status === 'busy' ? 'success' : 'warning');
      await load();
      await calcWcRoute(fromCode, toCode);
    } catch {
      showToast('Failed to update elevator status', 'error');
    }
  };

  const toggleRampPath = async (pw) => {
    try {
      if (pw.blocked) await unblockPathway(pw._id);
      else await blockPathway(pw._id, 'Ramp closed for maintenance');
      showToast(pw.blocked ? 'Ramp reopened' : 'Ramp marked unavailable — recalculating wheelchair route', pw.blocked ? 'success' : 'warning');
      await load();
      await calcWcRoute(fromCode, toCode);
    } catch {
      showToast('Failed to update ramp status', 'error');
    }
  };

  const workingCount = elevators.filter(e => e.status === 'working').length;
  const busyCount = elevators.filter(e => e.status === 'busy').length;
  const unavailableCount = elevators.filter(e => ['out_of_service', 'maintenance'].includes(e.status)).length;
  const hasSimulated = elevators.some(e => e.isDemo);

  const rampLocations = locations.filter(l => l.type === 'ramp');
  const rampPathways = pathways.filter(pw => pw.type === 'ramp' || rampLocations.some(r => r.code === pw.from || r.code === pw.to));
  const accessiblePathCount = pathways.filter(pw => pw.accessible && !pw.blocked).length;

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> Control Hub
          </Link>
          <span className="adv-num-pill">MODULE 05</span>
        </div>
        <div className="adv-header__title"><ArrowUpDown size={22} /> Elevator &amp; Accessibility Monitoring</div>
        <div className="adv-header__sub">
          Monitor elevator status (Available, Busy, Out of Service, Maintenance), ramps, and wheelchair-friendly A* alternative routing
        </div>
      </div>

      <div className="adv-body">
        <div className={`adv-notice ${hasSimulated ? 'adv-notice--demo' : 'adv-notice--info'}`}>
          <span className="adv-notice__icon">📡</span>
          <span>
            <strong>Telemetry Source:</strong> {hasSimulated ? 'Simulated IoT elevator sensors (labelled Simulated) are active where physical elevator telemetry is not connected.' : 'Connected IoT elevator telemetry active.'} Status changes automatically update elevator pathways in MongoDB and trigger A* wheelchair rerouting.
          </span>
        </div>

        {loading ? (
          <div className="loading-container"><div className="spinner" /><p>Loading elevators &amp; accessibility network…</p></div>
        ) : (
          <>
            {/* Status Summary */}
            <div className="adv-stats">
              <div className="adv-stat" style={{ '--sc': '#2e7d32' }}>
                <div className="adv-stat__icon"><CheckCircle size={18} /></div>
                <div><span className="adv-stat__val">{workingCount}</span><span className="adv-stat__label">Available</span></div>
              </div>
              <div className="adv-stat" style={{ '--sc': '#f9a825' }}>
                <div className="adv-stat__icon"><Clock size={18} /></div>
                <div><span className="adv-stat__val">{busyCount}</span><span className="adv-stat__label">Busy</span></div>
              </div>
              <div className="adv-stat" style={{ '--sc': '#c62828' }}>
                <div className="adv-stat__icon"><XCircle size={18} /></div>
                <div><span className="adv-stat__val">{unavailableCount}</span><span className="adv-stat__label">Out / Maintenance</span></div>
              </div>
              <div className="adv-stat" style={{ '--sc': '#00897b' }}>
                <div className="adv-stat__icon"><Accessibility size={18} /></div>
                <div><span className="adv-stat__val">{accessiblePathCount}</span><span className="adv-stat__label">Accessible Paths</span></div>
              </div>
            </div>

            {unavailableCount > 0 && (
              <div className="adv-alert-strip adv-alert-strip--high" style={{ marginBottom: 20 }}>
                <AlertTriangle size={18} />
                <div>
                  <strong>{unavailableCount} elevator(s) unavailable.</strong> A* wheelchair navigation automatically reroutes via operational elevators and ramps where possible.
                </div>
              </div>
            )}

            <div className="adv-split">
              {/* Left Column: Elevators & Ramps */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="adv-card" style={{ marginBottom: 0 }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title">🛗 Hospital Elevators ({elevators.length})</span>
                    <button type="button" className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
                  </div>
                  <div className="adv-card__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {elevators.map(el => {
                      const meta = STATUS_META[el.status] || STATUS_META.working;
                      return (
                        <div key={el._id} style={{ padding: 14, borderRadius: 12, border: `2px solid ${meta.border}`, background: meta.bg }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--navy)' }}>
                                {meta.icon} {el.name}
                                {el.isDemo && <span className="badge badge-gray" style={{ marginLeft: 6, fontSize: '0.65rem' }}>Simulated IoT</span>}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#546e7a', marginTop: 2 }}>
                                Node: <code>{el.locationCode}</code> · Serves Floors: <strong>{el.floors?.join(', ') || '1, 2, 3'}</strong>
                              </div>
                            </div>
                            <span className={`adv-badge adv-badge--${meta.badge}`}>{meta.label}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-sm btn-success" disabled={el.status === 'working'} style={{ fontSize: '0.72rem', padding: '4px 9px' }} onClick={() => setStatus(el._id, 'working')}>
                              Available
                            </button>
                            <button type="button" className="btn btn-sm btn-outline" disabled={el.status === 'busy'} style={{ fontSize: '0.72rem', padding: '4px 9px', borderColor: '#f9a825', color: '#e65100' }} onClick={() => setStatus(el._id, 'busy')}>
                              Busy
                            </button>
                            <button type="button" className="btn btn-sm btn-danger" disabled={el.status === 'out_of_service'} style={{ fontSize: '0.72rem', padding: '4px 9px' }} onClick={() => setStatus(el._id, 'out_of_service')}>
                              Out of Service
                            </button>
                            <button type="button" className="btn btn-sm btn-outline" disabled={el.status === 'maintenance'} style={{ fontSize: '0.72rem', padding: '4px 9px' }} onClick={() => setStatus(el._id, 'maintenance')}>
                              <Wrench size={11} /> Maintenance
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {elevators.length === 0 && (
                      <div className="adv-empty"><div className="adv-empty__sub">No elevator devices configured.</div></div>
                    )}
                  </div>
                </div>

                {/* Ramp Availability Monitoring */}
                <div className="adv-card" style={{ marginBottom: 0 }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title">♿ Ramps &amp; Step-Free Access ({rampPathways.length})</span>
                  </div>
                  <div className="adv-card__body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {rampPathways.length === 0 ? (
                      <div style={{ fontSize: '0.8rem', color: '#78909c' }}>No ramp pathways configured.</div>
                    ) : rampPathways.map(pw => (
                      <div key={pw._id} style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
                        padding: '10px 12px', borderRadius: 10,
                        background: pw.blocked ? '#fff5f5' : '#f1f8e9',
                        border: `1px solid ${pw.blocked ? '#ef9a9a' : '#a5d6a7'}`,
                      }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--navy)' }}>
                            {pw.fromName} ↔ {pw.toName}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#546e7a' }}>
                            {pw.distance}m · {pw.type} · {pw.blocked ? '🚫 Unavailable' : '✅ Ramp Open'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`btn btn-sm ${pw.blocked ? 'btn-success' : 'btn-danger'}`}
                          style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                          onClick={() => toggleRampPath(pw)}
                        >
                          {pw.blocked ? 'Reopen' : 'Block'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Wheelchair A* Route Calculator & Interactive Map */}
              <div>
                <div className="adv-card" style={{ marginBottom: 14 }}>
                  <div className="adv-card__head">
                    <span className="adv-card__title"><Accessibility size={16} /> Wheelchair-Friendly A* Route Planner</span>
                  </div>
                  <div className="adv-card__body">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, marginBottom: 10 }}>
                      <select className="form-select" value={fromCode} onChange={e => setFromCode(e.target.value)}>
                        {locations.filter(l => l.accessible && l.type !== 'corridor').map(l => (
                          <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                        ))}
                      </select>
                      <select className="form-select" value={toCode} onChange={e => setToCode(e.target.value)}>
                        {locations.filter(l => l.accessible && l.type !== 'corridor').map(l => (
                          <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                        ))}
                      </select>
                      <button type="button" className="btn btn-success btn-sm" onClick={() => calcWcRoute(fromCode, toCode)} disabled={calcLoading}>
                        <Navigation2 size={14} /> {calcLoading ? 'Routing…' : 'Calculate ♿'}
                      </button>
                    </div>
                    {wcRoute && (
                      <div style={{ padding: '9px 12px', borderRadius: 10, background: wcRoute.found ? '#e8f5e9' : '#ffebee', fontSize: '0.84rem' }}>
                        {wcRoute.found ? (
                          <span style={{ color: '#1b5e20', fontWeight: 700 }}>
                            ♿ Accessible A* Route: {wcRoute.totalDistance}m · {wcRoute.estimatedTime} min · Via operational elevators &amp; ramps only
                          </span>
                        ) : (
                          <span style={{ color: '#c62828', fontWeight: 700 }}>
                            🚫 No wheelchair-accessible route available — required elevators or ramps are blocked and stairs are excluded.
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <AdminHospitalMap
                  title="Accessibility, Elevators & Wheelchair A* Route"
                  locations={locations}
                  pathways={pathways}
                  floor={floor}
                  onFloorChange={setFloor}
                  route={wcRoute ? { ...wcRoute, wheelchair: true } : null}
                  routeColor="#2e7d32"
                  selectedFrom={fromCode}
                  selectedTo={toCode}
                  highlightMode="accessibility"
                />

                {wcRoute?.instructions?.length > 0 && (
                  <div className="adv-card" style={{ marginTop: 16, marginBottom: 0 }}>
                    <div className="adv-card__head"><span className="adv-card__title">♿ Wheelchair Route Instructions</span></div>
                    <div className="adv-card__body" style={{ maxHeight: 180, overflowY: 'auto', padding: '10px 14px' }}>
                      {wcRoute.instructions.map((s, i) => (
                        <div key={i} style={{ padding: '7px 10px', marginBottom: 4, borderRadius: 8, background: i === 0 ? '#e8f5e9' : i === wcRoute.instructions.length - 1 ? '#fff3e0' : '#f4fbf5', fontSize: '0.82rem', display: 'flex', gap: 8 }}>
                          <span style={{ minWidth: 20, height: 20, borderRadius: '50%', background: '#2e7d32', color: 'white', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
