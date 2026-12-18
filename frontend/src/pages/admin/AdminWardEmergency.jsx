import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, RefreshCw, CheckCircle, Clock,
  Navigation2, User, ChevronDown, ChevronRight, Eye
} from 'lucide-react';
import { getEmergencyCases, updateCaseStatus, escalateCase, doctorAck, addInstruction, recalcRoute } from '../../api/wardEmergency';
import { getLocations } from '../../api/locations';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const URGENCY_BADGE = {
  CRITICAL: 'adv-badge--high',
  URGENT:   'adv-badge--moderate',
  MODERATE: 'adv-badge--resolved',
};
const STATUS_COLOR = {
  'New Emergency':       '#d32f2f',
  'Alert Sent':          '#e65100',
  'Doctor Acknowledged': '#1565c0',
  'Doctor En Route':     '#0288d1',
  'Doctor Arrived':      '#2e7d32',
  'Case Closed':         '#546e7a',
  'Escalated':           '#6a1b9a',
  'Demo':                '#90a4ae',
};

export default function AdminWardEmergency() {
  const [cases, setCases]       = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState(null);
  const [instrText, setInstrText] = useState('');
  const [docFromCode, setDocFromCode] = useState('F1-ENTRANCE');
  const [routeCalc, setRouteCalc] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const { showToast } = useToastContext();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [casesRes, locRes] = await Promise.all([getEmergencyCases({ limit: 60 }), getLocations()]);
      setCases(casesRes.data || []);
      setLocations(locRes.data || []);
    } catch { showToast('Failed to load emergency cases', 'error'); }
    finally { setLoading(false); }
  }, [showToast]);

  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  const changeStatus = async (id, status) => {
    try {
      const res = await updateCaseStatus(id, { caseStatus: status });
      setCases(cs => cs.map(c => c._id === id ? res.data : c));
      if (selected?._id === id) setSelected(res.data);
      showToast(`Status → ${status}`, 'success');
    } catch { showToast('Failed to update status', 'error'); }
  };

  const handleEscalate = async (id) => {
    try {
      const res = await escalateCase(id);
      setCases(cs => cs.map(c => c._id === id ? res.data : c));
      if (selected?._id === id) setSelected(res.data);
      showToast('Escalated to next available doctor', 'success');
    } catch { showToast('Escalation failed', 'error'); }
  };

  const handleAck = async (id) => {
    try {
      const res = await doctorAck(id, { fromCode: docFromCode });
      setCases(cs => cs.map(c => c._id === id ? res.data : c));
      setSelected(res.data);
      showToast('Doctor acknowledged and route calculated', 'success');
    } catch { showToast('Failed', 'error'); }
  };

  const handleAddInstruction = async (id) => {
    if (!instrText.trim()) { showToast('Enter instruction text', 'warning'); return; }
    try {
      const res = await addInstruction(id, instrText.trim());
      setSelected(res.data);
      setInstrText('');
      showToast('Instruction added', 'success');
    } catch { showToast('Failed to add instruction', 'error'); }
  };

  const handleRecalc = async (id) => {
    setRouteCalc(true);
    try {
      const res = await recalcRoute(id, { fromCode: docFromCode });
      setSelected(res.data);
      showToast(`Route: ${res.data.routeDistance}m, ${res.data.etaMinutes} min`, 'success');
    } catch { showToast(selected?.routeDistance === 0 ? 'No valid route found' : 'Route calc failed', 'error'); }
    finally { setRouteCalc(false); }
  };

  const floorLocs = locations.filter(l => l.type !== 'corridor');
  const filtered  = statusFilter === 'all' ? cases : cases.filter(c => c.caseStatus === statusFilter);

  const statBuckets = {
    active:   cases.filter(c => !['Case Closed','Demo'].includes(c.caseStatus)).length,
    critical: cases.filter(c => c.urgency === 'CRITICAL' && !['Case Closed','Demo'].includes(c.caseStatus)).length,
    closed:   cases.filter(c => c.caseStatus === 'Case Closed').length,
  };

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header" style={{ background: 'linear-gradient(135deg, #b71c1c, #c62828)' }}>
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary"><ArrowLeft size={14} /> Control Hub</Link>
          <span className="adv-num-pill">EMERGENCY</span>
        </div>
        <div className="adv-header__title"><AlertTriangle size={22} /> Ward Emergency Command Centre</div>
        <div className="adv-header__sub">Live emergency case tracking · A* doctor navigation · Escalation management</div>
      </div>

      <div className="adv-body">
        <div className="adv-notice adv-notice--warning">
          <span className="adv-notice__icon">⚠️</span>
          <span><strong>DEMO MODE:</strong> All emergency cases shown are demonstration records. No real doctor, SMS or telephone integration is active. For a real emergency, follow hospital emergency protocol and call 112.</span>
        </div>

        {/* Stats */}
        <div className="adv-stats">
          <div className="adv-stat" style={{ '--sc': '#d32f2f' }}><div className="adv-stat__icon"><AlertTriangle size={18} /></div><div><span className="adv-stat__val">{statBuckets.active}</span><span className="adv-stat__label">Active Cases</span></div></div>
          <div className="adv-stat" style={{ '--sc': '#c62828' }}><div className="adv-stat__icon"><AlertTriangle size={18} /></div><div><span className="adv-stat__val">{statBuckets.critical}</span><span className="adv-stat__label">🔴 Critical</span></div></div>
          <div className="adv-stat" style={{ '--sc': '#2e7d32' }}><div className="adv-stat__icon"><CheckCircle size={18} /></div><div><span className="adv-stat__val">{statBuckets.closed}</span><span className="adv-stat__label">Closed</span></div></div>
          <div className="adv-stat" style={{ '--sc': '#1565c0' }}><div className="adv-stat__icon"><Navigation2 size={18} /></div><div><span className="adv-stat__val">{cases.length}</span><span className="adv-stat__label">Total Cases</span></div></div>
        </div>

        {/* Table */}
        <div className="adv-card">
          <div className="adv-card__head">
            <span className="adv-card__title">Emergency Cases</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="form-select" style={{ width: 'auto', fontSize: '0.8rem' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                {['New Emergency','Alert Sent','Doctor Acknowledged','Doctor En Route','Doctor Arrived','Escalated','Case Closed','Demo'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
            </div>
          </div>
          <div className="adv-card__body" style={{ padding: 0 }}>
            {loading ? <div className="loading-container"><div className="spinner" /></div>
            : filtered.length === 0 ? <div className="adv-empty"><div className="adv-empty__icon">🏥</div><div className="adv-empty__sub">No emergency cases yet. Submit a demo emergency from the Ward Emergency Assistant.</div></div>
            : (
              <div className="adv-table-wrap">
                <table className="adv-table">
                  <thead>
                    <tr><th>Case ID</th><th>Ward / Bed</th><th>Patient</th><th>Urgency</th><th>Doctor</th><th>ETA</th><th>Status</th><th>Time</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {filtered.map(c => (
                      <tr key={c._id}>
                        <td><code style={{ fontSize: '0.78rem' }}>{c.caseId}</code></td>
                        <td><strong>{c.wardName}</strong><br /><small style={{ color: '#90a4ae' }}>Bed {c.bedNumber}, F{c.floor}</small></td>
                        <td style={{ fontSize: '0.82rem' }}>{c.patientToken || '—'}</td>
                        <td><span className={`adv-badge ${URGENCY_BADGE[c.urgency] || ''}`}>{c.urgency}</span></td>
                        <td style={{ fontSize: '0.82rem' }}>{c.assignedDoctorName || '—'}</td>
                        <td>{c.etaMinutes > 0 ? `~${c.etaMinutes}m` : '—'}</td>
                        <td><span style={{ background: STATUS_COLOR[c.caseStatus] + '22', color: STATUS_COLOR[c.caseStatus], fontWeight: 700, fontSize: '0.75rem', padding: '3px 9px', borderRadius: 20, border: `1px solid ${STATUS_COLOR[c.caseStatus]}40` }}>{c.caseStatus}</span></td>
                        <td style={{ fontSize: '0.74rem', color: '#90a4ae', whiteSpace: 'nowrap' }}>{new Date(c.createdAt).toLocaleString()}</td>
                        <td><button className="btn btn-sm btn-primary" style={{ padding: '4px 8px' }} onClick={() => setSelected(c)}><Eye size={12} /> Manage</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Case Detail Modal */}
      <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={`Emergency Case — ${selected?.caseId || ''}`} size="lg">
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px,1fr))', gap: 10, background: '#fff5f5', padding: 12, borderRadius: 10, border: '1px solid #ffcdd2' }}>
              {[
                ['Ward', selected.wardName],
                ['Bed', selected.bedNumber],
                ['Floor', selected.floor],
                ['Patient Token', selected.patientToken || '—'],
                ['Urgency', selected.urgency],
                ['Caller Lang', selected.callerLang?.toUpperCase()],
                ['Demo', selected.isDemo ? 'Yes' : 'No'],
                ['Flags', selected.criticalFlags?.join(', ') || 'none'],
              ].map(([k,v]) => (
                <div key={k}><small style={{ color: '#607d8b' }}>{k}</small><div style={{ fontWeight: 700 }}>{v}</div></div>
              ))}
            </div>

            <div><strong style={{ fontSize: '0.84rem' }}>Symptoms</strong><p style={{ margin: '4px 0', padding: 10, borderRadius: 8, background: '#f8faff', fontSize: '0.86rem' }}>{selected.symptoms || '—'}</p></div>

            {/* Status control */}
            <div>
              <strong style={{ fontSize: '0.84rem' }}>Update Case Status</strong>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 8 }}>
                {['Alert Sent','Doctor Acknowledged','Doctor En Route','Doctor Arrived','Case Closed'].map(s => (
                  <button key={s} className={`btn btn-sm ${selected.caseStatus === s ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => changeStatus(selected._id, s)}>{s}</button>
                ))}
              </div>
            </div>

            {/* Escalation */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-sm btn-danger" onClick={() => handleEscalate(selected._id)}>⚡ Escalate to Next Doctor</button>
              <button className="btn btn-sm btn-success" onClick={() => handleAck(selected._id)}>✅ Doctor Acknowledged</button>
            </div>

            {/* A* Route */}
            <div>
              <strong style={{ fontSize: '0.84rem' }}>A* Doctor Route</strong>
              <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                <select className="form-select" style={{ flex: 1 }} value={docFromCode} onChange={e => setDocFromCode(e.target.value)}>
                  {floorLocs.map(l => <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>)}
                </select>
                <button className="btn btn-sm btn-primary" onClick={() => handleRecalc(selected._id)} disabled={routeCalc}>
                  <Navigation2 size={13} /> {routeCalc ? 'Calculating…' : 'Calculate Route'}
                </button>
              </div>
              {selected.routeDistance > 0 && (
                <div style={{ marginTop: 10, background: 'var(--navy)', borderRadius: 10, padding: '12px 14px', color: 'white' }}>
                  <div style={{ fontWeight: 700, marginBottom: 6, fontSize: '0.85rem' }}>📍 Route: {selected.routeDistance}m · ~{selected.etaMinutes} min</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 160, overflowY: 'auto' }}>
                    {selected.routeInstructions?.map((s, i) => (
                      <div key={i} style={{ display: 'flex', gap: 7, fontSize: '0.8rem', background: 'rgba(255,255,255,0.08)', padding: '5px 8px', borderRadius: 7 }}>
                        <span style={{ minWidth: 20, height: 20, borderRadius: '50%', background: 'var(--sky-blue)', color: 'white', fontSize: '0.68rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i+1}</span>
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Doctor instructions (relay only) */}
            <div>
              <strong style={{ fontSize: '0.84rem' }}>Relay Doctor Instructions</strong>
              <div className="adv-notice adv-notice--warning" style={{ padding: '8px 10px', marginTop: 6 }}>
                <span>⚕️ Only relay instructions explicitly provided by the assigned doctor. Never generate medical advice independently.</span>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input className="form-input" value={instrText} onChange={e => setInstrText(e.target.value)}
                  placeholder="Enter doctor's exact instruction here…" />
                <button className="btn btn-sm btn-primary" onClick={() => handleAddInstruction(selected._id)}>Relay</button>
              </div>
              {selected.doctorInstructions?.length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {selected.doctorInstructions.map((ins, i) => (
                    <div key={i} style={{ padding: '7px 10px', background: '#e8f5e9', borderRadius: 7, fontSize: '0.82rem', border: '1px solid #a5d6a7' }}>
                      <strong>Doctor says:</strong> "{ins.text}"
                      <span style={{ float: 'right', color: '#90a4ae', fontSize: '0.72rem' }}>{new Date(ins.issuedAt).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Audit log */}
            {selected.auditLog?.length > 0 && (
              <div>
                <strong style={{ fontSize: '0.84rem' }}>Audit Log</strong>
                <div style={{ marginTop: 6, maxHeight: 130, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {selected.auditLog.map((a, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', borderRadius: 6, background: '#f4f8ff', fontSize: '0.76rem' }}>
                      <span><strong>{a.action}</strong>{a.note ? ` — ${a.note.substring(0,60)}` : ''}</span>
                      <span style={{ color: '#78909c' }}>{a.by} · {new Date(a.at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button className="btn btn-outline" onClick={() => setSelected(null)}>Close</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
