import React, { useState, useEffect } from 'react';
import { AlertOctagon, RefreshCw, Plus, Trash2, CheckCircle, Search, Activity } from 'lucide-react';
import { getRisks, getRiskSummary, createRisk, updateRisk, deleteRisk, autoAnalyzeRisks } from '../../api/risks';
import { getLocations } from '../../api/locations';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const LEVEL_ICON  = { low: '🟢', moderate: '🟡', high: '🔴' };
const LEVEL_COLOR = { low: '#2e7d32', moderate: '#e65100', high: '#c62828' };
const CATEGORY_ICON = {
  crowd: '👥', corridor_blocked: '🚧', elevator_fault: '🛗',
  emergency_history: '🚨', hazard: '⚠️',
};

export default function AdminRiskPrediction() {
  const [risks, setRisks]           = useState([]);
  const [summary, setSummary]       = useState(null);
  const [locations, setLocations]  = useState([]);
  const [loading, setLoading]       = useState(true);
  const [analyzing, setAnalyzing]  = useState(false);
  const [addOpen, setAddOpen]      = useState(false);
  const [search, setSearch]        = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [form, setForm] = useState({ locationCode: '', floor: 1, riskLevel: 'moderate', category: 'hazard', description: '', recommendation: '' });
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [rRes, sRes, lRes] = await Promise.all([getRisks({}), getRiskSummary(), getLocations()]);
      setRisks(rRes.data);
      setSummary(sRes.data);
      setLocations(lRes.data.filter(l => l.type !== 'corridor'));
    } catch { showToast('Failed to load risk data', 'error'); }
    finally { setLoading(false); }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const res = await autoAnalyzeRisks();
      showToast(res.data.message, 'success');
      load();
    } catch { showToast('Auto-analysis failed', 'error'); }
    finally { setAnalyzing(false); }
  };

  const handleResolve = async (id) => {
    await updateRisk(id, { status: 'resolved' });
    showToast('Risk marked as resolved', 'success');
    load();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this risk report?')) return;
    await deleteRisk(id);
    showToast('Risk report deleted', 'info');
    load();
  };

  const handleAdd = async () => {
    if (!form.locationCode || !form.riskLevel || !form.category || !form.description) {
      showToast('All required fields must be filled', 'warning'); return;
    }
    const loc = locations.find(l => l.code === form.locationCode);
    await createRisk({ ...form, floor: loc?.floor || form.floor });
    showToast('Risk report created', 'success');
    setAddOpen(false);
    setForm({ locationCode: '', floor: 1, riskLevel: 'moderate', category: 'hazard', description: '', recommendation: '' });
    load();
  };

  const filtered = risks.filter(r => {
    const matchSearch = !search || r.locationCode.toLowerCase().includes(search.toLowerCase()) || r.description.toLowerCase().includes(search.toLowerCase());
    const matchLevel  = levelFilter === 'all' || r.riskLevel === levelFilter;
    return matchSearch && matchLevel;
  });

  // Chart data
  const byLevel = summary?.byLevel || { low: 0, moderate: 0, high: 0 };
  const maxVal  = Math.max(...Object.values(byLevel), 1);

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__title"><AlertOctagon size={22} /> AI-Based Emergency Risk Prediction</div>
        <div className="adv-header__sub">Historical safety and hazard analysis — administrative decision support</div>
      </div>

      <div className="adv-body">
        {/* Disclaimer */}
        <div className="adv-notice adv-notice--warning">
          <span className="adv-notice__icon">⚠️</span>
          <span><strong>Disclaimer:</strong> Risk predictions are based on submitted safety reports and sensor data. These are administrative decision-support tools only. They do not replace professional emergency assessments, and no emergency services are automatically dispatched.</span>
        </div>

        {/* Stats */}
        <div className="adv-stats">
          {[
            { val: summary?.total ?? 0,   label: 'Total Active Risks',  color: '#1565c0' },
            { val: byLevel.high,          label: '🔴 High Risk',         color: '#c62828' },
            { val: byLevel.moderate,      label: '🟡 Moderate Risk',     color: '#e65100' },
            { val: summary?.resolved30 ?? 0, label: '✅ Resolved (30d)', color: '#2e7d32' },
          ].map((s, i) => (
            <div key={i} className="adv-stat" style={{ '--sc': s.color }}>
              <div className="adv-stat__icon"><AlertOctagon size={18} /></div>
              <div><span className="adv-stat__val">{s.val}</span><span className="adv-stat__label">{s.label}</span></div>
            </div>
          ))}
        </div>

        {loading ? <div className="loading-container"><div className="spinner" /></div> : (
          <>
            {/* Chart + Auto-Analyze */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 20, marginBottom: 20 }}>
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head"><span className="adv-card__title">📊 Risk Level Distribution</span></div>
                <div className="adv-card__body">
                  <div className="adv-chart">
                    {(['low','moderate','high']).map(lvl => (
                      <div key={lvl} className="adv-chart__bar-wrap">
                        <span className="adv-chart__val">{byLevel[lvl]}</span>
                        <div className={`adv-chart__bar adv-chart__bar--${lvl}`}
                          style={{ height: `${Math.round((byLevel[lvl] / maxVal) * 80)}px` }} />
                        <span className="adv-chart__label" style={{ color: LEVEL_COLOR[lvl] }}>
                          {LEVEL_ICON[lvl]} {lvl}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Top recommendations */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head"><span className="adv-card__title">🛡️ Preventive Recommendations</span></div>
                <div className="adv-card__body" style={{ maxHeight: 260, overflowY: 'auto' }}>
                  {(summary?.top5 || []).length === 0 ? (
                    <div className="adv-empty"><div className="adv-empty__sub">No high-risk active reports</div></div>
                  ) : summary.top5.map((r, i) => (
                    <div key={i} style={{ padding: '8px 12px', marginBottom: 6, borderRadius: 'var(--radius-md)', background: '#fff5f5', border: '1px solid #ef9a9a', fontSize: '0.85rem' }}>
                      <strong>🔴 {r.locationCode}</strong> — {r.description}
                      {r.recommendation && (
                        <div style={{ marginTop: 4, color: '#546e7a', fontSize: '0.8rem' }}>💡 {r.recommendation}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Risk table */}
            <div className="adv-card">
              <div className="adv-card__head">
                <span className="adv-card__title">📋 Risk Reports</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={13} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: '#90a4ae' }} />
                    <input className="form-input" style={{ paddingLeft: 26, height: 32, fontSize: '0.8rem', width: 180 }}
                      placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
                  </div>
                  <select className="form-select" style={{ width: 'auto', height: 32, fontSize: '0.8rem' }} value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
                    <option value="all">All Levels</option><option value="high">High</option><option value="moderate">Moderate</option><option value="low">Low</option>
                  </select>
                  <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
                  <button className="btn btn-sm btn-success" onClick={handleAnalyze} disabled={analyzing}>
                    <Activity size={13} /> {analyzing ? 'Analyzing…' : 'Auto-Analyze'}
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => setAddOpen(true)}><Plus size={14} /> Add</button>
                </div>
              </div>
              <div className="adv-card__body" style={{ padding: 0 }}>
                {filtered.length === 0 ? (
                  <div className="adv-empty"><div className="adv-empty__icon">📋</div><div className="adv-empty__sub">No risk reports found</div></div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead>
                        <tr><th>Location</th><th>Floor</th><th>Level</th><th>Category</th><th>Description</th><th>Reported</th><th>Status</th><th>Actions</th></tr>
                      </thead>
                      <tbody>
                        {filtered.map(r => (
                          <tr key={r._id} className={`risk-${r.riskLevel}`}>
                            <td><strong>{r.locationCode}</strong></td>
                            <td>{r.floor}</td>
                            <td><span className={`adv-badge adv-badge--${r.riskLevel}`}>{LEVEL_ICON[r.riskLevel]} {r.riskLevel}</span></td>
                            <td><span className="badge badge-blue">{CATEGORY_ICON[r.category]} {r.category.replace('_',' ')}</span></td>
                            <td style={{ maxWidth: 240, fontSize: '0.8rem' }}>{r.description.length > 70 ? r.description.slice(0,69) + '…' : r.description}</td>
                            <td style={{ fontSize: '0.75rem', color: '#90a4ae', whiteSpace: 'nowrap' }}>{new Date(r.reportedAt).toLocaleDateString()}</td>
                            <td><span className={`adv-badge ${r.status === 'active' ? `adv-badge--${r.riskLevel}` : 'adv-badge--resolved'}`}>{r.status}</span></td>
                            <td>
                              {r.status === 'active' && (
                                <button className="btn btn-sm btn-success" style={{ padding: '3px 8px' }} onClick={() => handleResolve(r._id)} title="Mark resolved">
                                  <CheckCircle size={13} />
                                </button>
                              )}
                              <button className="btn btn-sm btn-danger" style={{ padding: '3px 8px' }} onClick={() => handleDelete(r._id)}>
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

      {/* Add Risk Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="⚠️ Add Risk Report">
        <div>
          <div className="form-group"><label className="form-label">Location *</label>
            <select className="form-select" value={form.locationCode} onChange={e => setForm(f => ({ ...f, locationCode: e.target.value }))}>
              <option value="">— Select location —</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} (Floor {l.floor})</option>)}
            </select></div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-group"><label className="form-label">Risk Level *</label>
              <select className="form-select" value={form.riskLevel} onChange={e => setForm(f => ({ ...f, riskLevel: e.target.value }))}>
                <option value="low">🟢 Low</option><option value="moderate">🟡 Moderate</option><option value="high">🔴 High</option>
              </select></div>
            <div className="form-group"><label className="form-label">Category *</label>
              <select className="form-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                <option value="crowd">👥 Crowd</option>
                <option value="corridor_blocked">🚧 Corridor Blocked</option>
                <option value="elevator_fault">🛗 Elevator Fault</option>
                <option value="emergency_history">🚨 Emergency History</option>
                <option value="hazard">⚠️ Hazard</option>
              </select></div>
          </div>
          <div className="form-group"><label className="form-label">Description *</label>
            <textarea className="form-textarea" rows={2} value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Describe the safety concern..." /></div>
          <div className="form-group"><label className="form-label">Recommendation</label>
            <textarea className="form-textarea" rows={2} value={form.recommendation}
              onChange={e => setForm(f => ({ ...f, recommendation: e.target.value }))}
              placeholder="Preventive action recommendation..." /></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleAdd}>Save Report</button>
            <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setAddOpen(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
