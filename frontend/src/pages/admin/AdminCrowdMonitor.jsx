import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, ArrowLeft, RefreshCw, Plus, Trash2, Search,
  Navigation2, Layers, AlertTriangle, Eye, CheckCircle, Clock, Image as ImageIcon
} from 'lucide-react';
import {
  getCrowdReports, getCrowdPrediction, submitCrowdReport,
  updateCrowdReportStatus, deleteCrowdReport, getCrowdAvoidRoute,
  fixStuckCrowdStatuses
} from '../../api/crowd';
import { getLocations } from '../../api/locations';
import { getPathways } from '../../api/pathways';
import AdminHospitalMap from '../../components/admin/AdminHospitalMap';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const LEVEL_COLOR = { low: '#2e7d32', moderate: '#e65100', medium: '#e65100', high: '#c62828', critical: '#b71c1c' };
const LEVEL_ICON  = { low: '🟢', moderate: '🟡', medium: '🟡', high: '🔴', critical: '🚨' };
const STATUS_META = {
  pending:      { label: 'Pending',      badge: 'badge-orange', icon: <Clock size={12} /> },
  under_review: { label: 'Under Review', badge: 'badge-blue',   icon: <AlertTriangle size={12} /> },
  resolved:     { label: 'Resolved',     badge: 'badge-green',  icon: <CheckCircle size={12} /> },
};

function bucketLevel(lvl) {
  if (lvl === 'medium' || lvl === 'moderate') return 'moderate';
  if (lvl === 'critical' || lvl === 'high') return 'high';
  return 'low';
}

export default function AdminCrowdMonitor() {
  const [reports, setReports] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [mapFloor, setMapFloor] = useState(1);
  const [fromCode, setFromCode] = useState('F1-ENTRANCE');
  const [toCode, setToCode] = useState('F1-EMERGENCY');
  const [avoidData, setAvoidData] = useState(null);
  const [avoidLoading, setAvoidLoading] = useState(false);
  const [form, setForm] = useState({ location: '', crowdLevel: 'medium', personCount: '', description: '', source: 'manual' });
  const [selectedReport, setSelectedReport] = useState(null);
  const [editStatus, setEditStatus] = useState('pending');
  const [editResponse, setEditResponse] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const { showToast } = useToastContext();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, pRes, lRes, pwRes] = await Promise.all([
        getCrowdReports({ limit: 100 }),
        getCrowdPrediction(),
        getLocations(),
        getPathways(),
      ]);
      setReports(rRes.data || []);
      setPredictions(pRes.data?.predictions || []);
      setLocations(lRes.data || []);
      setPathways((pwRes.data || []).map(pw => ({
        ...pw,
        from: pw.from?.code || pw.from,
        to: pw.to?.code || pw.to,
      })));
    } catch {
      showToast('Failed to load crowd monitoring data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async () => {
    if (!form.location || !form.crowdLevel || !form.description.trim()) {
      showToast('Location, crowd level, and description are required', 'warning');
      return;
    }
    if (form.personCount !== '' && Number(form.personCount) < 0) {
      showToast('Person count cannot be negative', 'warning');
      return;
    }
    try {
      const loc = locations.find(l => l.code === form.location);
      await submitCrowdReport({
        location: form.location,
        floor: loc?.floor || 1,
        crowdLevel: form.crowdLevel,
        personCount: Number(form.personCount) || 0,
        description: form.description.trim(),
        source: form.source || 'manual',
      });
      showToast('Crowd report recorded', 'success');
      setAddOpen(false);
      setForm({ location: '', crowdLevel: 'medium', personCount: '', description: '', source: 'manual' });
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit report', 'error');
    }
  };

  const openDetailModal = (r) => {
    setSelectedReport(r);
    setEditStatus(r.status || 'pending');
    setEditResponse(r.adminResponse || '');
  };

  const handleStatusSave = async () => {
    if (!selectedReport) return;
    setSavingStatus(true);
    try {
      const res = await updateCrowdReportStatus(selectedReport._id, {
        status: editStatus,
        adminResponse: editResponse,
      });
      setReports(rs => rs.map(r => r._id === selectedReport._id ? res.data : r));
      setSelectedReport(res.data);
      showToast('Report status updated and reporter notified', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update report status', 'error');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this crowd report?')) return;
    try {
      await deleteCrowdReport(id);
      setReports(rs => rs.filter(r => r._id !== id));
      if (selectedReport?._id === id) setSelectedReport(null);
      showToast('Report deleted', 'info');
    } catch { showToast('Failed to delete report', 'error'); }
  };

  const handleSuggestAvoidRoute = async () => {
    if (!fromCode || !toCode) return;
    setAvoidLoading(true);
    try {
      const res = await getCrowdAvoidRoute({ fromCode, toCode, wheelchair: false });
      setAvoidData(res.data);
      const fls = [...new Set((res.data.alternativeRoute?.pathDetails || []).map(l => l.floor).filter(Boolean))];
      if (fls.length) setMapFloor(fls[0]);
    } catch {
      showToast('Could not calculate crowd-avoiding route', 'error');
    } finally {
      setAvoidLoading(false);
    }
  };

  const locMap = useMemo(() => new Map(locations.map(l => [l.code, l])), [locations]);

  const latestByLoc = useMemo(() => {
    const m = new Map();
    for (const r of reports) {
      if (!m.has(r.location)) m.set(r.location, r);
    }
    return m;
  }, [reports]);

  const crowdedCorridors = useMemo(() => {
    return [...latestByLoc.values()].filter(r => {
      const loc = locMap.get(r.location);
      const b = bucketLevel(r.crowdLevel);
      return loc?.type === 'corridor' && (b === 'high' || b === 'moderate');
    });
  }, [latestByLoc, locMap]);

  const crowdedWaiting = useMemo(() => {
    return [...latestByLoc.values()].filter(r => {
      const loc = locMap.get(r.location);
      const b = bucketLevel(r.crowdLevel);
      return ['waiting', 'reception', 'registration'].includes(loc?.type) && (b === 'high' || b === 'moderate');
    });
  }, [latestByLoc, locMap]);

  const dist = { low: 0, moderate: 0, high: 0 };
  reports.forEach(r => { dist[bucketLevel(r.crowdLevel)]++; });
  const maxVal = Math.max(...Object.values(dist), 1);

  const floorTotals = [1, 2, 3].map(f => ({
    floor: f,
    total: reports.filter(r => r.floor === f).length,
    high: reports.filter(r => r.floor === f && bucketLevel(r.crowdLevel) === 'high').length,
  }));
  const maxFloorVal = Math.max(...floorTotals.map(x => x.total), 1);

  const pendingCount = reports.filter(r => (r.status || 'pending') === 'pending').length;

  const filteredReports = reports.filter(r => {
    if (floorFilter !== 'all' && r.floor !== Number(floorFilter)) return false;
    if (roleFilter !== 'all' && (r.reporterRole || 'admin') !== roleFilter) return false;
    if (statusFilter !== 'all' && (r.status || 'pending') !== statusFilter) return false;
    if (locationFilter !== 'all' && r.location !== locationFilter) return false;
    if (levelFilter !== 'all') {
      if (levelFilter === 'moderate' && !['moderate', 'medium'].includes(r.crowdLevel)) return false;
      else if (levelFilter !== 'moderate' && r.crowdLevel !== levelFilter) return false;
    }
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const locName = locMap.get(r.location)?.name || r.locationName || '';
    return (
      (r.reportId || '').toLowerCase().includes(q) ||
      (r.reporterName || '').toLowerCase().includes(q) ||
      (r.staffId || '').toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q) ||
      locName.toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> Control Hub
          </Link>
          <span className="adv-num-pill">MODULE 06</span>
        </div>
        <div className="adv-header__title"><Users size={22} /> Crowd &amp; Congestion Monitoring</div>
        <div className="adv-header__sub">
          Live staff &amp; security crowd reports, floor-wise analytics, congested corridors &amp; waiting zones, and A* crowd-avoidance routing
        </div>
      </div>

      <div className="adv-body">
        <div className="adv-notice adv-notice--info">
          <span className="adv-notice__icon">📡</span>
          <span>
            <strong>Verified Report Basis:</strong> Reports submitted by authorized Staff and Security accounts appear here in real time from MongoDB, alongside any connected sensor feeds.
          </span>
        </div>

        {loading ? (
          <div className="loading-container"><div className="spinner" /><p>Loading crowd reports…</p></div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="adv-stats">
              <div className="adv-stat" style={{ '--sc': '#1565c0' }}>
                <div className="adv-stat__icon"><Users size={18} /></div>
                <div><span className="adv-stat__val">{reports.length}</span><span className="adv-stat__label">Total Reports</span></div>
              </div>
              <div className="adv-stat" style={{ '--sc': '#e65100' }}>
                <div className="adv-stat__icon"><Clock size={18} /></div>
                <div><span className="adv-stat__val">{pendingCount}</span><span className="adv-stat__label">Pending Review</span></div>
              </div>
              <div className="adv-stat" style={{ '--sc': '#c62828' }}>
                <div className="adv-stat__icon"><AlertTriangle size={18} /></div>
                <div><span className="adv-stat__val">{dist.high}</span><span className="adv-stat__label">🔴 High / Critical</span></div>
              </div>
              <div className="adv-stat" style={{ '--sc': '#0277bd' }}>
                <div className="adv-stat__icon"><Layers size={18} /></div>
                <div><span className="adv-stat__val">{crowdedCorridors.length + crowdedWaiting.length}</span><span className="adv-stat__label">Congested Zones</span></div>
              </div>
            </div>

            {/* Charts + Interactive Crowd Map */}
            <div className="adv-split" style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="adv-card" style={{ marginBottom: 0 }}>
                  <div className="adv-card__head"><span className="adv-card__title">📊 Level &amp; Floor Breakdown</span></div>
                  <div className="adv-card__body">
                    {reports.length === 0 ? (
                      <div className="adv-empty" style={{ padding: 16 }}><div className="adv-empty__sub">No crowd reports submitted yet</div></div>
                    ) : (
                      <>
                        <div className="adv-chart" style={{ marginBottom: 18 }}>
                          {(['low', 'moderate', 'high']).map(lvl => (
                            <div key={lvl} className="adv-chart__bar-wrap">
                              <span className="adv-chart__val">{dist[lvl]}</span>
                              <div className={`adv-chart__bar adv-chart__bar--${lvl}`} style={{ height: `${Math.max(6, Math.round((dist[lvl] / maxVal) * 76))}px` }} />
                              <span className="adv-chart__label" style={{ color: LEVEL_COLOR[lvl] }}>{LEVEL_ICON[lvl]} {lvl}</span>
                            </div>
                          ))}
                        </div>
                        <div style={{ borderTop: '1px solid #eef4fb', paddingTop: 12 }}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#546e7a', marginBottom: 8 }}>FLOOR-WISE REPORTS</div>
                          {floorTotals.map(ft => (
                            <div key={ft.floor} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                              <span style={{ width: 52, fontSize: '0.78rem', fontWeight: 700 }}>Floor {ft.floor}</span>
                              <div style={{ flex: 1, height: 10, background: '#edf4fc', borderRadius: 999, overflow: 'hidden' }}>
                                <div style={{ width: `${ft.total ? Math.max(8, Math.round((ft.total / maxFloorVal) * 100)) : 0}%`, height: '100%', background: ft.high > 0 ? '#e53935' : '#1565c0' }} />
                              </div>
                              <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{ft.total} ({ft.high} high)</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Crowded Corridors & Waiting Areas */}
                <div className="adv-card" style={{ marginBottom: 0 }}>
                  <div className="adv-card__head"><span className="adv-card__title">🚧 Congested Corridors &amp; Waiting Zones</span></div>
                  <div className="adv-card__body" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#546e7a', marginBottom: 4 }}>CROWDED CORRIDORS</div>
                      {crowdedCorridors.length === 0 ? (
                        <div style={{ fontSize: '0.78rem', color: '#2e7d32' }}>No congested corridors currently reported.</div>
                      ) : crowdedCorridors.map(r => (
                        <div key={r._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', fontSize: '0.8rem' }}>
                          <span><strong>{locMap.get(r.location)?.name || r.location}</strong> (F{r.floor})</span>
                          <span className={`adv-badge adv-badge--${bucketLevel(r.crowdLevel)}`}>{LEVEL_ICON[r.crowdLevel]} {r.crowdLevel}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ borderTop: '1px solid #eef4fb', paddingTop: 8 }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#546e7a', marginBottom: 4 }}>CROWDED WAITING AREAS</div>
                      {crowdedWaiting.length === 0 ? (
                        <div style={{ fontSize: '0.78rem', color: '#2e7d32' }}>No congested waiting areas reported.</div>
                      ) : crowdedWaiting.map(r => (
                        <div key={r._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', fontSize: '0.8rem' }}>
                          <span><strong>{locMap.get(r.location)?.name || r.location}</strong> (F{r.floor})</span>
                          <span className={`adv-badge adv-badge--${bucketLevel(r.crowdLevel)}`}>{LEVEL_ICON[r.crowdLevel]} {r.crowdLevel}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Suggest Alternative A* Pathway Avoiding Crowds */}
                <div className="adv-card" style={{ marginBottom: 0 }}>
                  <div className="adv-card__head"><span className="adv-card__title">🧭 Suggest Crowd-Avoidance A* Path</span></div>
                  <div className="adv-card__body">
                    <div className="form-group" style={{ marginBottom: 8 }}>
                      <label className="form-label" style={{ fontSize: '0.76rem' }}>From</label>
                      <select className="form-select" value={fromCode} onChange={e => setFromCode(e.target.value)}>
                        {locations.filter(l => l.type !== 'corridor').map(l => (
                          <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 10 }}>
                      <label className="form-label" style={{ fontSize: '0.76rem' }}>To</label>
                      <select className="form-select" value={toCode} onChange={e => setToCode(e.target.value)}>
                        {locations.filter(l => l.type !== 'corridor').map(l => (
                          <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%', justifyContent: 'center' }}
                      disabled={avoidLoading}
                      onClick={handleSuggestAvoidRoute}
                    >
                      <Navigation2 size={14} /> {avoidLoading ? 'Calculating A*…' : 'Suggest Low-Crowd A* Route'}
                    </button>
                    {avoidData && (
                      <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: avoidData.alternativeRoute?.found ? '#e8f5e9' : '#fff8e1', fontSize: '0.8rem' }}>
                        {avoidData.crowdedLocations?.length === 0 ? (
                          <span style={{ color: '#2e7d32' }}>No active high/critical crowd zones in last 24h. Standard A* route ({avoidData.normalRoute?.totalDistance}m) is optimal.</span>
                        ) : avoidData.alternativeRoute?.found ? (
                          <div style={{ color: '#1b5e20', fontWeight: 700 }}>
                            {avoidData.rerouted
                              ? `✅ Detour Suggested (${avoidData.alternativeRoute.totalDistance}m vs ${avoidData.normalRoute.totalDistance}m standard), avoiding ${avoidData.crowdedLocations.join(', ')}`
                              : `✅ Optimal A* route (${avoidData.alternativeRoute.totalDistance}m) already avoids high-crowd zones.`}
                          </div>
                        ) : (
                          <span style={{ color: '#e65100', fontWeight: 600 }}>
                            ⚠️ All paths pass through reported crowded zones ({avoidData.crowdedLocations.join(', ')}). Showing shortest open route ({avoidData.normalRoute?.totalDistance}m).
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <AdminHospitalMap
                  title="High-Traffic & Crowd Congestion Map"
                  locations={locations}
                  pathways={pathways}
                  floor={mapFloor}
                  onFloorChange={setMapFloor}
                  route={avoidData?.alternativeRoute?.found ? avoidData.alternativeRoute : avoidData?.normalRoute}
                  altRoute={avoidData?.rerouted ? avoidData.normalRoute : null}
                  routeColor="#1565c0"
                  selectedFrom={avoidData ? fromCode : null}
                  selectedTo={avoidData ? toCode : null}
                  crowdMap={latestByLoc}
                  highlightMode="crowd"
                />
              </div>
            </div>

            {predictions.length > 0 && (
              <div className="adv-card" style={{ marginBottom: 20 }}>
                <div className="adv-card__head"><span className="adv-card__title">📈 Location Congestion Patterns (From Submitted Reports)</span></div>
                <div className="adv-card__body" style={{ padding: 0 }}>
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead><tr><th>Location</th><th>Floor</th><th>Dominant Level</th><th>Reports</th><th>Peak Window</th><th>Confidence</th></tr></thead>
                      <tbody>
                        {predictions.map((p, i) => (
                          <tr key={i}>
                            <td><strong>{locMap.get(p.location)?.name || p.location}</strong></td>
                            <td>F{p.floor}</td>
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
                </div>
              </div>
            )}

            {/* Connected Staff & Security Crowd Reports Table */}
            <div className="adv-card">
              <div className="adv-card__head" style={{ flexWrap: 'wrap', gap: 10 }}>
                <span className="adv-card__title">📋 Crowd &amp; Incident Reports ({filteredReports.length})</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <select className="form-select" style={{ width: 'auto', padding: '5px 10px', fontSize: '0.78rem' }} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
                    <option value="all">All Roles</option>
                    <option value="staff">Staff</option>
                    <option value="security">Security</option>
                    <option value="admin">Admin</option>
                  </select>
                  <select className="form-select" style={{ width: 'auto', padding: '5px 10px', fontSize: '0.78rem' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="under_review">Under Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <select className="form-select" style={{ width: 'auto', padding: '5px 10px', fontSize: '0.78rem' }} value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
                    <option value="all">All Levels</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="moderate">Moderate</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                  <select className="form-select" style={{ width: 'auto', padding: '5px 10px', fontSize: '0.78rem', maxWidth: 165 }} value={locationFilter} onChange={e => setLocationFilter(e.target.value)}>
                    <option value="all">All Locations</option>
                    {locations.map(l => (
                      <option key={l.code} value={l.code}>{l.name}</option>
                    ))}
                  </select>
                  <select className="form-select" style={{ width: 'auto', padding: '5px 10px', fontSize: '0.78rem' }} value={floorFilter} onChange={e => setFloorFilter(e.target.value)}>
                    <option value="all">All Floors</option>
                    <option value="1">Floor 1</option>
                    <option value="2">Floor 2</option>
                    <option value="3">Floor 3</option>
                  </select>
                  <div style={{ position: 'relative' }}>
                    <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#90a4ae' }} />
                    <input
                      className="form-input"
                      style={{ padding: '5px 10px 5px 28px', fontSize: '0.78rem', width: 170 }}
                      placeholder="Search ID, reporter, location..."
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                    />
                  </div>
                  <button type="button" className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /></button>
                  <button type="button" className="btn btn-sm btn-outline" title="Fix existing reports where Admin wrote a resolved response but status stayed Pending"
                    onClick={async () => {
                      try {
                        const res = await fixStuckCrowdStatuses();
                        showToast(res.data.message, 'success');
                        load();
                      } catch { showToast('Fix operation failed', 'error'); }
                    }}
                  >
                    <CheckCircle size={13} /> Fix Stuck Statuses
                  </button>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => setAddOpen(true)}><Plus size={14} /> Add Report</button>
                </div>
              </div>
              <div className="adv-card__body" style={{ padding: 0 }}>
                {filteredReports.length === 0 ? (
                  <div className="adv-empty">
                    <div className="adv-empty__icon">📋</div>
                    <div className="adv-empty__sub">No crowd reports match the current filters.</div>
                  </div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead>
                        <tr>
                          <th>Report ID</th>
                          <th>Reporter</th>
                          <th>Staff / Sec ID</th>
                          <th>Role</th>
                          <th>Location</th>
                          <th>Level</th>
                          <th>People</th>
                          <th>Description</th>
                          <th>Photo</th>
                          <th>Submitted</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredReports.map(r => {
                          const st = STATUS_META[r.status || 'pending'] || STATUS_META.pending;
                          const lvlBucket = bucketLevel(r.crowdLevel);
                          const roleLabel = r.reporterRole ? r.reporterRole.charAt(0).toUpperCase() + r.reporterRole.slice(1) : 'Admin';
                          return (
                            <tr key={r._id}>
                              <td><code>{r.reportId || r._id.slice(-6).toUpperCase()}</code></td>
                              <td><strong>{r.reporterName || r.reportedBy || 'System'}</strong></td>
                              <td>{r.staffId ? <code>{r.staffId}</code> : '—'}</td>
                              <td>
                                <span className={`badge ${r.reporterRole === 'security' ? 'badge-orange' : r.reporterRole === 'staff' ? 'badge-blue' : 'badge-gray'}`}>
                                  {roleLabel}
                                </span>
                              </td>
                              <td>
                                <strong>{r.locationName || locMap.get(r.location)?.name || r.location}</strong>
                                <div style={{ fontSize: '0.7rem', color: '#78909c' }}>F{r.floor} · {r.location}</div>
                              </td>
                              <td>
                                <span className={`adv-badge adv-badge--${lvlBucket}`}>
                                  {LEVEL_ICON[r.crowdLevel]} {r.crowdLevel}
                                </span>
                              </td>
                              <td><strong>{r.personCount ?? '—'}</strong></td>
                              <td style={{ maxWidth: 190, fontSize: '0.78rem' }}>
                                {r.description ? (r.description.length > 55 ? `${r.description.slice(0, 54)}…` : r.description) : '—'}
                              </td>
                              <td>
                                {r.photoUrl ? (
                                  <a href={r.photoUrl} target="_blank" rel="noreferrer" title="View uploaded photo">
                                    <img src={r.photoUrl} alt="Crowd" style={{ width: 42, height: 32, objectFit: 'cover', borderRadius: 6, border: '1px solid #cfd8dc' }} />
                                  </a>
                                ) : (
                                  <span style={{ color: '#b0bec5', fontSize: '0.75rem' }}>—</span>
                                )}
                              </td>
                              <td style={{ fontSize: '0.74rem', color: '#607d8b', whiteSpace: 'nowrap' }}>
                                {new Date(r.createdAt || r.reportedAt).toLocaleString()}
                              </td>
                              <td>
                                <span className={`badge ${st.badge}`} style={{ gap: 4 }}>
                                  {st.icon} {st.label}
                                </span>
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: 5 }}>
                                  <button type="button" className="btn btn-sm btn-primary" style={{ padding: '4px 8px', fontSize: '0.72rem' }} onClick={() => openDetailModal(r)} title="Inspect & Respond">
                                    <Eye size={12} /> Manage
                                  </button>
                                  <button type="button" className="btn btn-sm btn-danger" style={{ padding: '4px 8px' }} onClick={() => handleDelete(r._id)} title="Delete">
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Admin Submit Report Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Submit Crowd Observation">
        <div>
          <div className="form-group">
            <label className="form-label">Location (Room, Corridor or Waiting Area) *</label>
            <select className="form-select" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}>
              <option value="">Select location</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} ({l.type}, Floor {l.floor})</option>)}
            </select>
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Crowd Level *</label>
              <select className="form-select" value={form.crowdLevel} onChange={e => setForm(f => ({ ...f, crowdLevel: e.target.value }))}>
                <option value="low">🟢 Low</option>
                <option value="medium">🟡 Medium</option>
                <option value="high">🔴 High</option>
                <option value="critical">🚨 Critical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Approximate People Count *</label>
              <input className="form-input" type="number" min="0" placeholder="e.g. 20" value={form.personCount} onChange={e => setForm(f => ({ ...f, personCount: e.target.value }))} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea className="form-textarea" rows={3} placeholder="Describe the crowd issue..." value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleSubmit}>Submit Report</button>
            <button type="button" className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setAddOpen(false)}>Cancel</button>
          </div>
        </div>
      </Modal>

      {/* Report Detail, Status Update & History Modal */}
      <Modal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title={`Report Details — ${selectedReport?.reportId || ''}`}
        size="lg"
      >
        {selectedReport && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, background: '#f5f9ff', padding: 12, borderRadius: 10, border: '1px solid #dce9fb' }}>
              <div><small style={{ color: '#607d8b' }}>Reporter Name</small><div style={{ fontWeight: 700 }}>{selectedReport.reporterName || selectedReport.reportedBy}</div></div>
              <div><small style={{ color: '#607d8b' }}>Staff / Security ID</small><div style={{ fontWeight: 700 }}>{selectedReport.staffId || '—'}</div></div>
              <div><small style={{ color: '#607d8b' }}>Reporter Role</small><div style={{ fontWeight: 700, textTransform: 'capitalize' }}>{selectedReport.reporterRole || 'admin'}</div></div>
              <div><small style={{ color: '#607d8b' }}>Location</small><div style={{ fontWeight: 700 }}>{selectedReport.locationName || locMap.get(selectedReport.location)?.name || selectedReport.location} (F{selectedReport.floor})</div></div>
              <div><small style={{ color: '#607d8b' }}>Crowd Level</small><div style={{ fontWeight: 700, textTransform: 'capitalize' }}>{LEVEL_ICON[selectedReport.crowdLevel]} {selectedReport.crowdLevel}</div></div>
              <div><small style={{ color: '#607d8b' }}>People Count</small><div style={{ fontWeight: 700 }}>{selectedReport.personCount ?? 0}</div></div>
            </div>

            <div>
              <strong style={{ fontSize: '0.84rem' }}>Description</strong>
              <p style={{ marginTop: 4, padding: 10, borderRadius: 8, background: '#f8faff', border: '1px solid #e3ecf8', fontSize: '0.86rem' }}>
                {selectedReport.description || 'No description provided.'}
              </p>
            </div>

            {selectedReport.photoUrl && (
              <div>
                <strong style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <ImageIcon size={14} /> Uploaded Photo
                </strong>
                <a href={selectedReport.photoUrl} target="_blank" rel="noreferrer">
                  <img src={selectedReport.photoUrl} alt="Uploaded crowd evidence" style={{ maxHeight: 220, borderRadius: 10, border: '1px solid #d5e5f9' }} />
                </a>
              </div>
            )}

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Update Report Status</label>
                <select className="form-select" value={editStatus} onChange={e => setEditStatus(e.target.value)}>
                  <option value="pending">Pending</option>
                  <option value="under_review">Under Review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Submitted At</label>
                <input className="form-input" value={new Date(selectedReport.createdAt || selectedReport.reportedAt).toLocaleString()} readOnly />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Admin Response (Sent to Reporter)</label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Enter action taken or instructions for staff/security..."
                value={editResponse}
                onChange={e => {
                  setEditResponse(e.target.value);
                  // Auto-suggest Resolved when response text implies it
                  const lower = e.target.value.toLowerCase();
                  if (/solved|resolved|fixed|completed|done|cleared|addressed|handled/.test(lower)) {
                    setEditStatus('resolved');
                  }
                }}
              />
              {editResponse && /solved|resolved|fixed|completed|done|cleared|addressed|handled/.test(editResponse.toLowerCase()) && editStatus !== 'resolved' && (
                <div className="alert alert-info" style={{ marginTop: 6, fontSize: '0.78rem', padding: '7px 10px' }}>
                  💡 Your response suggests this is resolved. Status has been auto-set to <strong>Resolved</strong>.
                </div>
              )}
            </div>

            {selectedReport.statusHistory?.length > 0 && (
              <div>
                <strong style={{ fontSize: '0.82rem' }}>Report Status History</strong>
                <div style={{ marginTop: 6, maxHeight: 130, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selectedReport.statusHistory.map((h, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '6px 10px', borderRadius: 8, background: '#f4f8ff', fontSize: '0.78rem' }}>
                      <span><strong style={{ textTransform: 'capitalize' }}>{h.status.replace('_', ' ')}</strong> — {h.response}</span>
                      <span style={{ color: '#78909c' }}>{h.updatedBy} · {new Date(h.updatedAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {/* One-click Mark as Resolved */}
              {editStatus !== 'resolved' && (
                <button
                  type="button"
                  className="btn btn-success"
                  style={{ flex: 1, justifyContent: 'center' }}
                  disabled={savingStatus}
                  onClick={async () => {
                    setEditStatus('resolved');
                    if (!editResponse.trim()) {
                      setEditResponse('Problem reviewed and resolved by Admin.');
                    }
                    setSavingStatus(true);
                    try {
                      const res = await updateCrowdReportStatus(selectedReport._id, {
                        status: 'resolved',
                        adminResponse: editResponse.trim() || 'Problem reviewed and resolved by Admin.',
                      });
                      setReports(rs => rs.map(r => r._id === selectedReport._id ? res.data : r));
                      setSelectedReport(res.data);
                      showToast('✅ Report marked as Resolved — reporter notified', 'success');
                    } catch (err) {
                      showToast(err.response?.data?.message || 'Failed to resolve report', 'error');
                    } finally { setSavingStatus(false); }
                  }}
                >
                  <CheckCircle size={15} /> Mark as Resolved
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1, justifyContent: 'center' }}
                disabled={savingStatus}
                onClick={handleStatusSave}
              >
                {savingStatus ? 'Saving…' : 'Save Status & Notify Reporter'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setSelectedReport(null)}>Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
