import React, { useState, useEffect } from 'react';
import { BarChart2, RefreshCw, Plus, Trash2, AlertTriangle, Info, Search } from 'lucide-react';
import { getCrowdReports, getCrowdPrediction, submitCrowdReport, deleteCrowdReport } from '../../api/crowd';
import { getLocations } from '../../api/locations';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const LEVEL_COLOR = { low: '#2e7d32', moderate: '#e65100', high: '#c62828' };
const LEVEL_ICON  = { low: '🟢', moderate: '🟡', high: '🔴' };

export default function AdminCrowdPrediction() {
  const [predictions, setPredictions]   = useState([]);
  const [reports, setReports]           = useState([]);
  const [locations, setLocations]       = useState([]);
  const [loading, setLoading]           = useState(true);
  const [addOpen, setAddOpen]           = useState(false);
  const [search, setSearch]             = useState('');
  const [form, setForm]                 = useState({ location: '', floor: 1, crowdLevel: 'moderate', personCount: '' });
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [predRes, repRes, locRes] = await Promise.all([
        getCrowdPrediction(), getCrowdReports({ limit: 30 }), getLocations()
      ]);
      setPredictions(predRes.data.predictions || []);
      setReports(repRes.data);
      setLocations(locRes.data.filter(l => l.type !== 'corridor'));
    } catch { showToast('Failed to load crowd data', 'error'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async () => {
    if (!form.location || !form.crowdLevel) { showToast('Location and crowd level are required', 'warning'); return; }
    try {
      const loc = locations.find(l => l.code === form.location);
      await submitCrowdReport({ ...form, floor: loc?.floor || form.floor, personCount: Number(form.personCount) || 0 });
      showToast('Crowd report submitted', 'success');
      setAddOpen(false);
      setForm({ location: '', floor: 1, crowdLevel: 'moderate', personCount: '' });
      load();
    } catch { showToast('Failed to submit report', 'error'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this report?')) return;
    await deleteCrowdReport(id);
    showToast('Report deleted', 'info');
    load();
  };

  const totalHigh = reports.filter(r => r.crowdLevel === 'high').length;
  const peakHour  = (() => {
    const hc = Array(24).fill(0);
    reports.forEach(r => hc[new Date(r.reportedAt).getHours()]++);
    const peak = hc.indexOf(Math.max(...hc));
    return reports.length ? `${peak}:00` : '—';
  })();

  const filteredReports = reports.filter(r =>
    !search || r.location.toLowerCase().includes(search.toLowerCase())
  );

  // Chart data
  const dist = { low: 0, moderate: 0, high: 0 };
  reports.forEach(r => dist[r.crowdLevel]++);
  const maxVal = Math.max(...Object.values(dist), 1);

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__title"><BarChart2 size={22} /> AI-Based Crowd Prediction</div>
        <div className="adv-header__sub">Predictive crowd analysis based on historical navigation and visitor data</div>
      </div>

      <div className="adv-body">
        {/* Notice */}
        <div className="adv-notice adv-notice--warning">
          <span className="adv-notice__icon">⚠️</span>
          <span><strong>Estimation Notice:</strong> Predictions are based on submitted crowd reports. Accuracy improves with more data. Results are indicative only — not medically or operationally certified predictions.</span>
        </div>

        {/* Stats */}
        <div className="adv-stats">
          {[
            { val: reports.length, label: 'Total Reports',    color: '#1565c0' },
            { val: totalHigh,      label: 'High-Crowd Alerts',color: '#c62828' },
            { val: predictions.length, label: 'Locations Tracked', color: '#6a1b9a' },
            { val: peakHour,       label: 'Estimated Peak Hour', color: '#e65100' },
          ].map((s, i) => (
            <div key={i} className="adv-stat" style={{ '--sc': s.color }}>
              <div className="adv-stat__icon"><BarChart2 size={18} /></div>
              <div>
                <span className="adv-stat__val">{s.val}</span>
                <span className="adv-stat__label">{s.label}</span>
              </div>
            </div>
          ))}
        </div>

        {loading ? <div className="loading-container"><div className="spinner" /></div> : (
          <>
            {/* Chart + Predictions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 20, marginBottom: 20 }}>

              {/* Distribution bar chart */}
              <div className="adv-card">
                <div className="adv-card__head"><span className="adv-card__title">📊 Crowd Level Distribution</span></div>
                <div className="adv-card__body">
                  {reports.length === 0 ? (
                    <div className="adv-empty"><div className="adv-empty__icon">📊</div><div className="adv-empty__sub">No data yet</div></div>
                  ) : (
                    <div className="adv-chart">
                      {(['low','moderate','high']).map(lvl => (
                        <div key={lvl} className="adv-chart__bar-wrap">
                          <span className="adv-chart__val">{dist[lvl]}</span>
                          <div
                            className={`adv-chart__bar adv-chart__bar--${lvl}`}
                            style={{ height: `${Math.round((dist[lvl] / maxVal) * 80)}px` }}
                          />
                          <span className="adv-chart__label" style={{ color: LEVEL_COLOR[lvl] }}>
                            {LEVEL_ICON[lvl]} {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* High-crowd alerts */}
              <div className="adv-card">
                <div className="adv-card__head"><span className="adv-card__title">🔴 High-Crowd Alerts</span></div>
                <div className="adv-card__body">
                  {reports.filter(r => r.crowdLevel === 'high').length === 0 ? (
                    <div className="adv-empty"><div className="adv-empty__sub">✅ No high-crowd alerts currently</div></div>
                  ) : (
                    reports.filter(r => r.crowdLevel === 'high').slice(0, 5).map((r, i) => (
                      <div key={i} className="adv-alert-strip adv-alert-strip--high">
                        <span>🔴</span>
                        <div>
                          <strong>{r.location}</strong> — Floor {r.floor}
                          <div style={{ fontSize: '0.78rem', fontWeight: 400 }}>
                            {r.personCount > 0 ? `${r.personCount} people · ` : ''}{new Date(r.reportedAt).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Prediction table */}
            <div className="adv-card" style={{ marginBottom: 20 }}>
              <div className="adv-card__head">
                <span className="adv-card__title">🤖 Location Predictions</span>
                <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /> Refresh</button>
              </div>
              <div className="adv-card__body">
                {predictions.length === 0 ? (
                  <div className="adv-notice adv-notice--info">
                    <span className="adv-notice__icon"><Info size={16} /></span>
                    <span>Submit at least 3 crowd reports per location to generate predictions.</span>
                  </div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead>
                        <tr><th>Location</th><th>Floor</th><th>Predicted Level</th><th>Reports</th><th>Peak Hour</th><th>Confidence</th></tr>
                      </thead>
                      <tbody>
                        {predictions.map((p, i) => (
                          <tr key={i}>
                            <td><strong>{p.location}</strong></td>
                            <td>{p.floor}</td>
                            <td><span className={`adv-badge adv-badge--${p.predicted}`}>{LEVEL_ICON[p.predicted]} {p.predicted}</span></td>
                            <td>{p.reportsUsed}</td>
                            <td>{p.peakHour}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ flex: 1, background: '#f0f4f8', borderRadius: 4, height: 6, overflow: 'hidden' }}>
                                  <div style={{ width: `${p.confidence}%`, height: '100%', background: LEVEL_COLOR[p.predicted], borderRadius: 4 }} />
                                </div>
                                <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>{p.confidence}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Report history */}
            <div className="adv-card">
              <div className="adv-card__head">
                <span className="adv-card__title">📋 Report History</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: '#90a4ae', pointerEvents: 'none' }} />
                    <input className="form-input" style={{ paddingLeft: 28, height: 34, fontSize: '0.82rem' }}
                      placeholder="Search location..." value={search} onChange={e => setSearch(e.target.value)} />
                  </div>
                  <button className="btn btn-sm btn-primary" onClick={() => setAddOpen(true)}><Plus size={14} /> Add Report</button>
                </div>
              </div>
              <div className="adv-card__body" style={{ padding: 0 }}>
                {filteredReports.length === 0 ? (
                  <div className="adv-empty"><div className="adv-empty__icon">📋</div><div className="adv-empty__sub">No reports yet. Submit your first crowd report.</div></div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead><tr><th>Location</th><th>Floor</th><th>Level</th><th>People</th><th>Source</th><th>Reported At</th><th>Action</th></tr></thead>
                      <tbody>
                        {filteredReports.map(r => (
                          <tr key={r._id}>
                            <td>{r.location}</td>
                            <td>{r.floor}</td>
                            <td><span className={`adv-badge adv-badge--${r.crowdLevel}`}>{LEVEL_ICON[r.crowdLevel]} {r.crowdLevel}</span></td>
                            <td>{r.personCount || '—'}</td>
                            <td><span className="badge badge-blue">{r.source}</span></td>
                            <td style={{ fontSize: '0.78rem', color: '#90a4ae' }}>{new Date(r.reportedAt).toLocaleString()}</td>
                            <td>
                              <button className="btn btn-sm btn-danger" onClick={() => handleDelete(r._id)} style={{ padding: '3px 8px' }}>
                                <Trash2 size={13} />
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
          </>
        )}
      </div>

      {/* Add Report Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="📊 Submit Crowd Report">
        <div>
          <div className="form-group">
            <label className="form-label">Location *</label>
            <select className="form-select" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}>
              <option value="">— Select location —</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} (Floor {l.floor})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Crowd Level *</label>
            <select className="form-select" value={form.crowdLevel} onChange={e => setForm(f => ({ ...f, crowdLevel: e.target.value }))}>
              <option value="low">🟢 Low</option>
              <option value="moderate">🟡 Moderate</option>
              <option value="high">🔴 High</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Person Count (optional)</label>
            <input className="form-input" type="number" min="0" placeholder="Estimated number of people"
              value={form.personCount} onChange={e => setForm(f => ({ ...f, personCount: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleSubmit}>Submit Report</button>
            <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setAddOpen(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
