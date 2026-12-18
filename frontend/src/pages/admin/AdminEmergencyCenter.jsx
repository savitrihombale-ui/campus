import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Layers, ShieldAlert,
  RefreshCw, Plus, CheckCircle, Sparkles
} from 'lucide-react';
import { getLocations } from '../../api/locations';
import { getPathways } from '../../api/pathways';
import { getRisks, createRisk, updateRisk, autoAnalyzeRisks } from '../../api/risks';
import api from '../../api/axios';
import AdminHospitalMap from '../../components/admin/AdminHospitalMap';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const EMERGENCY_CATEGORIES = [
  { key: 'emergency',  label: 'Emergency Room',  types: ['emergency'],  icon: '🚨', color: '#c62828' },
  { key: 'icu',        label: 'ICU',             types: ['icu'],        icon: '❤️', color: '#b71c1c' },
  { key: 'bloodbank',  label: 'Blood Bank',      types: ['bloodbank'],  icon: '🩸', color: '#ad1457' },
  { key: 'first-aid',  label: 'First Aid',       types: ['first-aid'],  icon: '🩹', color: '#d32f2f' },
  { key: 'exit',       label: 'Emergency Exits', types: ['exit'],       icon: '🚪', color: '#e65100' },
];

export default function AdminEmergencyCenter() {
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [risks, setRisks] = useState([]);
  const [fromCode, setFromCode] = useState('F1-ENTRANCE');
  const [selectedCat, setSelectedCat] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [route, setRoute] = useState(null);
  const [floor, setFloor] = useState(1);
  const [riskModalOpen, setRiskModalOpen] = useState(false);
  const [riskForm, setRiskForm] = useState({
    locationCode: '', floor: 1, riskLevel: 'moderate', category: 'hazard', description: '', recommendation: '',
  });
  const [loading, setLoading] = useState(true);
  const [calcLoading, setCalcLoading] = useState(false);
  const { showToast } = useToastContext();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, pRes, rRes] = await Promise.all([
        getLocations(),
        getPathways(),
        getRisks({ status: 'active' }),
      ]);
      setLocations(lRes.data);
      setPathways(pRes.data.map(pw => ({
        ...pw,
        from: pw.from?.code || pw.from,
        fromName: pw.from?.name || pw.from,
        fromFloor: pw.from?.floor || 1,
        to: pw.to?.code || pw.to,
        toName: pw.to?.name || pw.to,
        toFloor: pw.to?.floor || 1,
      })));
      setRisks(rRes.data || []);
    } catch {
      showToast('Failed to load emergency centre data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const findNearestEmergency = async (cat) => {
    if (!fromCode) {
      showToast('Select a starting location first', 'warning');
      return;
    }
    const matchingLocs = locations.filter(l => cat.types.includes(l.type));
    if (matchingLocs.length === 0) {
      showToast(`No ${cat.label} locations found in hospital map`, 'warning');
      return;
    }

    setCalcLoading(true);
    try {
      const results = await Promise.all(
        matchingLocs.map(async (dest) => {
          const res = await api.post('/navigation/astar', { fromCode, toCode: dest.code, wheelchair: false });
          return { dest, route: res.data };
        })
      );

      const reachable = results
        .filter(r => r.route?.found)
        .sort((a, b) => a.route.totalDistance - b.route.totalDistance);

      setCandidates(results.sort((a, b) => (a.route?.found ? a.route.totalDistance : 1e9) - (b.route?.found ? b.route.totalDistance : 1e9)));

      if (reachable.length > 0) {
        const best = reachable[0];
        setSelectedCat({ ...cat, destCode: best.dest.code, destName: best.dest.name });
        setRoute(best.route);
        const fls = [...new Set((best.route.pathDetails || []).map(l => l.floor).filter(Boolean))];
        setFloor(fls[0] || best.dest.floor || 1);
      } else {
        setSelectedCat({ ...cat, destCode: matchingLocs[0].code, destName: matchingLocs[0].name });
        setRoute(results[0].route);
        showToast(`All paths to ${cat.label} are currently blocked!`, 'error');
      }
    } catch {
      showToast('Emergency A* route calculation failed', 'error');
    } finally {
      setCalcLoading(false);
    }
  };

  const handleAutoAnalyze = async () => {
    try {
      const res = await autoAnalyzeRisks();
      showToast(res.data?.message || 'Safety scan complete', 'info');
      load();
    } catch { showToast('Safety scan failed', 'error'); }
  };

  const handleResolveRisk = async (id) => {
    try {
      await updateRisk(id, { status: 'resolved' });
      showToast('Safety alert resolved', 'success');
      setRisks(rs => rs.filter(r => r._id !== id));
    } catch { showToast('Failed to resolve alert', 'error'); }
  };

  const handleCreateRisk = async () => {
    if (!riskForm.locationCode || !riskForm.description.trim()) {
      showToast('Location and description are required', 'warning');
      return;
    }
    try {
      const loc = locations.find(l => l.code === riskForm.locationCode);
      await createRisk({ ...riskForm, floor: loc?.floor || 1 });
      showToast('Safety alert recorded', 'success');
      setRiskModalOpen(false);
      setRiskForm({ locationCode: '', floor: 1, riskLevel: 'moderate', category: 'hazard', description: '', recommendation: '' });
      load();
    } catch { showToast('Failed to create safety alert', 'error'); }
  };

  const blockedAll = pathways.filter(pw => pw.blocked);
  const emergencyLocs = locations.filter(l => ['emergency', 'icu', 'bloodbank', 'first-aid', 'exit'].includes(l.type));

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> Control Hub
          </Link>
          <span className="adv-num-pill">MODULE 04</span>
        </div>
        <div className="adv-header__title"><AlertTriangle size={22} /> Emergency &amp; Safe Route Centre</div>
        <div className="adv-header__sub">
          Locate nearest Emergency Room, ICU, Blood Bank, First Aid &amp; Exits with shortest A* safe routes and active safety alerts
        </div>
      </div>

      <div className="adv-body">
        {/* Clear Navigation vs Emergency Response Distinction */}
        <div className="adv-notice adv-notice--warning">
          <span className="adv-notice__icon">⚠️</span>
          <span>
            <strong>Navigation Guidance Only:</strong> This module provides indoor A* wayfinding guidance to emergency facilities and exits. It does <strong>not</strong> dispatch ambulances, medical teams, or emergency response services. For life-threatening emergencies, contact hospital emergency response / call 112 immediately.
          </span>
        </div>

        {/* Summary Stats */}
        <div className="adv-stats">
          <div className="adv-stat" style={{ '--sc': '#d32f2f' }}>
            <div className="adv-stat__icon"><AlertTriangle size={18} /></div>
            <div><span className="adv-stat__val">{emergencyLocs.length}</span><span className="adv-stat__label">Emergency Nodes</span></div>
          </div>
          <div className="adv-stat" style={{ '--sc': '#e65100' }}>
            <div className="adv-stat__icon"><ShieldAlert size={18} /></div>
            <div><span className="adv-stat__val">{risks.length}</span><span className="adv-stat__label">Active Safety Alerts</span></div>
          </div>
          <div className="adv-stat" style={{ '--sc': blockedAll.length ? '#c62828' : '#2e7d32' }}>
            <div className="adv-stat__icon"><Layers size={18} /></div>
            <div><span className="adv-stat__val">{blockedAll.length}</span><span className="adv-stat__label">Blocked Pathways</span></div>
          </div>
        </div>

        {loading ? (
          <div className="loading-container"><div className="spinner" /><p>Loading emergency routing network…</p></div>
        ) : (
          <div className="adv-split">
            {/* Left Sidebar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head"><span className="adv-card__title">📍 Visitor Starting Location</span></div>
                <div className="adv-card__body">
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
              </div>

              <div className="adv-card" style={{ marginBottom: 0, border: '1px solid #ffcdd2' }}>
                <div className="adv-card__head">
                  <span className="adv-card__title" style={{ color: '#c62828' }}>🚑 Find Nearest Facility (A*)</span>
                </div>
                <div className="adv-card__body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {EMERGENCY_CATEGORIES.map(cat => {
                    const isSelected = selectedCat?.key === cat.key;
                    const count = locations.filter(l => cat.types.includes(l.type)).length;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => findNearestEmergency(cat)}
                        disabled={calcLoading}
                        className="btn"
                        style={{
                          width: '100%', justifyContent: 'flex-start', gap: 10,
                          background: isSelected ? cat.color : 'white',
                          color: isSelected ? 'white' : cat.color,
                          border: `2px solid ${cat.color}`,
                          fontSize: '0.86rem', fontWeight: 700, padding: '11px 14px', borderRadius: 12,
                        }}
                      >
                        <span style={{ fontSize: '1.15rem' }}>{cat.icon}</span>
                        <span>{cat.label} ({count})</span>
                        {isSelected && route?.found && (
                          <span style={{ marginLeft: 'auto', fontSize: '0.76rem' }}>
                            {route.totalDistance}m · {route.estimatedTime}m
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Candidate Ranking if multiple facilities exist (e.g. Exits or ICUs) */}
              {candidates.length > 1 && (
                <div className="adv-card" style={{ marginBottom: 0 }}>
                  <div className="adv-card__head"><span className="adv-card__title">🏁 Nearest Options Ranked</span></div>
                  <div className="adv-card__body" style={{ padding: '8px 14px' }}>
                    {candidates.map((c, idx) => (
                      <div
                        key={c.dest.code}
                        onClick={() => {
                          if (!c.route?.found) return;
                          setSelectedCat(prev => ({ ...prev, destCode: c.dest.code, destName: c.dest.name }));
                          setRoute(c.route);
                          setFloor(c.dest.floor || 1);
                        }}
                        style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          padding: '8px 4px', borderBottom: idx < candidates.length - 1 ? '1px solid #f0f4f8' : 'none',
                          cursor: c.route?.found ? 'pointer' : 'default', fontSize: '0.8rem',
                        }}
                      >
                        <span>
                          <strong>{c.dest.name}</strong> (F{c.dest.floor})
                        </span>
                        {c.route?.found
                          ? <span className="badge badge-green">{c.route.totalDistance}m</span>
                          : <span className="badge badge-red">Blocked</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Blocked Pathways across all floors */}
              <div className="adv-card" style={{ marginBottom: 0, border: blockedAll.length ? '1px solid #ef9a9a' : undefined }}>
                <div className="adv-card__head">
                  <span className="adv-card__title" style={{ color: blockedAll.length ? '#c62828' : 'var(--navy)' }}>
                    🚧 Blocked Pathways ({blockedAll.length})
                  </span>
                  <Link to="/admin/route-control" style={{ fontSize: '0.74rem', fontWeight: 700 }}>Manage →</Link>
                </div>
                <div className="adv-card__body" style={{ padding: '10px 14px' }}>
                  {blockedAll.length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: '#2e7d32', fontWeight: 600 }}>✅ All emergency corridors are clear.</div>
                  ) : blockedAll.map((pw, i) => (
                    <div key={pw._id || i} style={{ padding: '6px 0', fontSize: '0.78rem', color: '#c62828', borderBottom: i < blockedAll.length - 1 ? '1px solid #f0f4f8' : 'none' }}>
                      🚫 <strong>{pw.fromName} ↔ {pw.toName}</strong> (F{pw.fromFloor})
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Emergency Map + Route Steps + Safety Alerts */}
            <div>
              {selectedCat && route && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '13px 18px', marginBottom: 14,
                  background: route.found ? 'linear-gradient(135deg, #b71c1c, #e53935)' : '#37474f',
                  borderRadius: 14, color: 'white', flexWrap: 'wrap',
                }}>
                  <span>
                    <strong>{selectedCat.icon} Nearest {selectedCat.label}:</strong> {selectedCat.destName}
                  </span>
                  <span style={{ marginLeft: 'auto', fontWeight: 700, fontSize: '0.86rem' }}>
                    {route.found ? `📏 ${route.totalDistance}m · ⏱ ${route.estimatedTime} min` : '🚫 Blocked — no available path'}
                  </span>
                </div>
              )}

              <AdminHospitalMap
                title="Emergency Safe Route Map"
                locations={locations}
                pathways={pathways}
                floor={floor}
                onFloorChange={setFloor}
                route={route}
                routeColor="#d32f2f"
                selectedFrom={fromCode}
                selectedTo={selectedCat?.destCode}
                highlightMode="emergency"
              />

              {route?.instructions?.length > 0 && (
                <div className="adv-card" style={{ marginTop: 16 }}>
                  <div className="adv-card__head"><span className="adv-card__title" style={{ color: '#c62828' }}>📋 Emergency A* Route Directions</span></div>
                  <div className="adv-card__body" style={{ maxHeight: 190, overflowY: 'auto', padding: '10px 14px' }}>
                    {route.instructions.map((s, i) => (
                      <div key={i} style={{ padding: '7px 10px', marginBottom: 4, borderRadius: 8, background: i === 0 ? '#e8f5e9' : i === route.instructions.length - 1 ? '#ffebee' : '#fff8f8', fontSize: '0.82rem', display: 'flex', gap: 8 }}>
                        <span style={{ minWidth: 20, height: 20, borderRadius: '50%', background: '#d32f2f', color: 'white', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Safety Alerts Section */}
              <div className="adv-card" style={{ marginTop: 16, marginBottom: 0 }}>
                <div className="adv-card__head" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span className="adv-card__title"><ShieldAlert size={16} color="#e65100" /> Hospital Safety Alerts ({risks.length})</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-sm btn-outline" onClick={handleAutoAnalyze}><Sparkles size={13} /> Scan Hazards</button>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => setRiskModalOpen(true)}><Plus size={13} /> Add Alert</button>
                    <button type="button" className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
                  </div>
                </div>
                <div className="adv-card__body" style={{ padding: 0 }}>
                  {risks.length === 0 ? (
                    <div className="adv-empty" style={{ padding: '24px 16px' }}>
                      <div className="adv-empty__sub">No active safety alerts. All zones clear.</div>
                    </div>
                  ) : (
                    <div className="adv-table-wrap">
                      <table className="adv-table">
                        <thead><tr><th>Location</th><th>Floor</th><th>Severity</th><th>Category</th><th>Description</th><th>Action</th></tr></thead>
                        <tbody>
                          {risks.map(r => (
                            <tr key={r._id} className={`risk-${r.riskLevel}`}>
                              <td><strong>{locations.find(l => l.code === r.locationCode)?.name || r.locationCode}</strong></td>
                              <td>F{r.floor}</td>
                              <td><span className={`adv-badge adv-badge--${r.riskLevel}`}>{r.riskLevel.toUpperCase()}</span></td>
                              <td><span className="badge badge-gray">{r.category.replace(/_/g, ' ')}</span></td>
                              <td style={{ fontSize: '0.8rem' }}>{r.description}</td>
                              <td>
                                <button type="button" className="btn btn-sm btn-success" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => handleResolveRisk(r._id)}>
                                  <CheckCircle size={12} /> Resolve
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={riskModalOpen} onClose={() => setRiskModalOpen(false)} title="Create Safety Alert">
        <div>
          <div className="form-group">
            <label className="form-label">Location *</label>
            <select className="form-select" value={riskForm.locationCode} onChange={e => setRiskForm(f => ({ ...f, locationCode: e.target.value }))}>
              <option value="">Select location</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} (Floor {l.floor})</option>)}
            </select>
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Severity</label>
              <select className="form-select" value={riskForm.riskLevel} onChange={e => setRiskForm(f => ({ ...f, riskLevel: e.target.value }))}>
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Category</label>
              <select className="form-select" value={riskForm.category} onChange={e => setRiskForm(f => ({ ...f, category: e.target.value }))}>
                <option value="hazard">Hazard</option>
                <option value="corridor_blocked">Corridor Blocked</option>
                <option value="elevator_fault">Elevator Fault</option>
                <option value="crowd">Crowd</option>
                <option value="emergency_history">Emergency History</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea className="form-textarea" rows={3} value={riskForm.description} onChange={e => setRiskForm(f => ({ ...f, description: e.target.value }))} placeholder="Describe the safety hazard or blockage..." />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleCreateRisk}>Save Alert</button>
            <button type="button" className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setRiskModalOpen(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
