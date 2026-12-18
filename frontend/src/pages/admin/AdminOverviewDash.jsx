import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, UserCheck, Navigation2, TrendingUp, Ban, Building2,
  Activity, RefreshCw, ArrowLeft, Layers, Stethoscope, MapPin,
  Mail, Plus, Edit, Trash2, CheckCircle, XCircle
} from 'lucide-react';
import { getAdminAnalytics, getActivity } from '../../api/admin';
import { getDoctors, createDoctor, updateDoctor, deleteDoctor } from '../../api/doctors';
import { getDepartments } from '../../api/departments';
import { getLocations } from '../../api/locations';
import { getFloors } from '../../api/floors';
import { getFacilities } from '../../api/facilities';
import { getMessages, updateMessageStatus, deleteMessage } from '../../api/contact';
import { getActiveSessions } from '../../api/sessions';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

export default function AdminOverviewDash() {
  const [view, setView] = useState('analytics'); // 'analytics' | 'directory'
  const [period, setPeriod] = useState('daily'); // 'daily' | 'weekly' | 'monthly'
  const [analytics, setAnalytics] = useState(null);
  const [activity, setActivity] = useState([]);
  const [activeSessions, setActiveSessions] = useState({ count: 0, sessions: [] });
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [locations, setLocations] = useState([]);
  const [floors, setFloors] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [messages, setMessages] = useState([]);
  const [dirSection, setDirSection] = useState('departments');
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToastContext();

  const loadSessions = async () => {
    setSessionsLoading(true);
    try {
      const res = await getActiveSessions();
      setActiveSessions(res.data);
    } catch { /* sessions may not be loaded yet */ }
    finally { setSessionsLoading(false); }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [anRes, actRes, docRes, deptRes, locRes, flRes, facRes, msgRes] = await Promise.all([
        getAdminAnalytics(),
        getActivity(),
        getDoctors(),
        getDepartments(),
        getLocations(),
        getFloors(),
        getFacilities(),
        getMessages({ sort: 'newest' }),
      ]);
      setAnalytics(anRes.data);
      setActivity(actRes.data.slice(0, 20));
      setDoctors(docRes.data);
      setDepartments(deptRes.data);
      setLocations(locRes.data);
      setFloors(flRes.data);
      setFacilities(facRes.data);
      setMessages(msgRes.data);
    } catch {
      showToast('Failed to load hospital overview data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  // Load sessions on mount and poll every 15 seconds
  useEffect(() => {
    loadSessions();
    const interval = setInterval(loadSessions, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleSaveDoctor = async (doc) => {
    if (!doc.name?.trim() || !doc.specialization?.trim() || !doc.department) {
      showToast('Name, specialization, and department are required', 'warning');
      return;
    }
    try {
      if (doc._id) await updateDoctor(doc._id, doc);
      else await createDoctor(doc);
      setEditingDoctor(null);
      setDoctors((await getDoctors()).data);
      showToast('Doctor record saved', 'success');
    } catch (e) {
      showToast(e.response?.data?.message || 'Failed to save doctor', 'error');
    }
  };

  const handleDeleteDoctor = async (id) => {
    if (!window.confirm('Delete this doctor record?')) return;
    try {
      await deleteDoctor(id);
      setDoctors(ds => ds.filter(d => d._id !== id));
      showToast('Doctor removed', 'info');
    } catch { showToast('Failed to delete doctor', 'error'); }
  };

  const handleMsgStatus = async (id, status) => {
    try {
      const res = await updateMessageStatus(id, status);
      setMessages(ms => ms.map(m => m._id === id ? res.data : m));
      showToast(`Message marked ${status}`, 'success');
    } catch { showToast('Failed to update message', 'error'); }
  };

  const handleMsgDelete = async (id) => {
    if (!window.confirm('Delete this message?')) return;
    try {
      await deleteMessage(id);
      setMessages(ms => ms.filter(m => m._id !== id));
      showToast('Message deleted', 'info');
    } catch { showToast('Failed to delete message', 'error'); }
  };

  const s = analytics?.summary || {};
  const activeSeries = period === 'daily'
    ? (analytics?.dailySeries || [])
    : period === 'weekly'
    ? (analytics?.weeklySeries || [])
    : (analytics?.monthlySeries || []);
  const maxSeriesVal = Math.max(...activeSeries.map(d => d.count), 1);

  const topDepts = analytics?.topDepartments || [];
  const maxDeptVal = Math.max(...topDepts.map(d => d.count), 1);

  const topLocs = analytics?.topSearchedLocations || [];
  const maxLocVal = Math.max(...topLocs.map(d => d.count), 1);

  const totalNavModes = (s.standardNavs || 0) + (s.wheelchairNavs || 0);
  const wcPct = totalNavModes > 0 ? Math.round((s.wheelchairNavs / totalNavModes) * 100) : 0;

  const statCards = [
    { icon: <Users size={20} />,       label: 'Registered Users',   value: s.totalUsers ?? '—',       sub: `${s.doctors ?? 0} doctors · ${s.departments ?? 0} depts`, color: '#1565c0', bg: '#e3f2fd' },
    { icon: <UserCheck size={20} />,   label: 'Total Visitors',     value: (s.visitorAccounts ?? 0) + (s.anonymousNavRequests ?? 0), sub: `${s.visitorAccounts ?? 0} accounts · ${s.activeSessions ?? 0} live`, color: '#0277bd', bg: '#e1f5fe' },
    { icon: <TrendingUp size={20} />,  label: 'Daily Nav Requests', value: s.todayNavs ?? '—',        sub: `Today's A* requests`, color: '#00838f', bg: '#e0f7fa' },
    { icon: <Navigation2 size={20} />, label: 'Weekly / Monthly',   value: `${s.weeklyNavs ?? 0} / ${s.monthlyNavs ?? 0}`, sub: `${s.totalNavigations ?? 0} all-time routes`, color: '#1e5b94', bg: '#e8f1fb' },
    { icon: <Building2 size={20} />,   label: 'Mapped Locations',   value: s.locations ?? '—',        sub: `${s.facilities ?? 0} key facilities`, color: '#2e7d32', bg: '#e8f5e9' },
    { icon: <Ban size={20} />,         label: 'Blocked Pathways',   value: s.blockedPathways ?? '—',  sub: `of ${s.totalPathways ?? 0} total edges`, color: s.blockedPathways > 0 ? '#d32f2f' : '#2e7d32', bg: s.blockedPathways > 0 ? '#ffebee' : '#e8f5e9' },
  ];

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__top">
          <Link to="/admin" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> Control Hub
          </Link>
          <span className="adv-num-pill">MODULE 01</span>
        </div>
        <div className="adv-header__title"><Activity size={22} /> Hospital Overview Dashboard</div>
        <div className="adv-header__sub">
          Real-time navigation analytics, daily/weekly/monthly trends, top departments, searched locations, and hospital directory
        </div>
      </div>

      <div className="adv-body">
        {/* Top Mode Tabs */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
          <div className="adv-tabs" style={{ marginBottom: 0 }}>
            <button type="button" className={`adv-tab${view === 'analytics' ? ' adv-tab--active' : ''}`} onClick={() => setView('analytics')}>
              <Activity size={15} /> Analytics &amp; Activity
            </button>
            <button type="button" className={`adv-tab${view === 'directory' ? ' adv-tab--active' : ''}`} onClick={() => setView('directory')}>
              <Building2 size={15} /> Hospital Directory &amp; Inbox ({s.unreadMessages || 0} new)
            </button>
          </div>
          <button type="button" className="btn btn-sm btn-outline" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> Refresh Data
          </button>
        </div>

        {loading ? (
          <div className="loading-container"><div className="spinner" /><p>Loading hospital analytics…</p></div>
        ) : view === 'analytics' ? (
          <>
            {/* 6 KPI Stat Cards */}
            <div className="adv-stats" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
              {statCards.map((c, i) => (
                <div key={i} className="adv-stat" style={{ '--sc': c.color }}>
                  <div className="adv-stat__icon" style={{ background: c.bg, color: c.color }}>{c.icon}</div>
                  <div>
                    <span className="adv-stat__val">{c.value}</span>
                    <span className="adv-stat__label">{c.label}</span>
                    <div style={{ fontSize: '0.7rem', color: '#78909c', marginTop: 2 }}>{c.sub}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Daily / Weekly / Monthly Navigation Trend Chart + Mode Breakdown */}
            <div className="adv-grid-2" style={{ marginBottom: 20 }}>
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span className="adv-card__title">📈 Navigation Volume ({period.charAt(0).toUpperCase() + period.slice(1)})</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {['daily', 'weekly', 'monthly'].map(p => (
                      <button
                        key={p}
                        type="button"
                        className={`btn btn-sm ${period === p ? 'btn-primary' : 'btn-outline'}`}
                        style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                        onClick={() => setPeriod(p)}
                      >
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="adv-card__body">
                  {activeSeries.every(d => d.count === 0) ? (
                    <div className="adv-empty" style={{ padding: '24px 12px' }}>
                      <div className="adv-empty__sub">No navigation requests recorded in this {period} window yet.</div>
                    </div>
                  ) : null}
                  <div className="adv-chart" style={{ height: 150, alignItems: 'flex-end', gap: 10 }}>
                    {activeSeries.map((pt, i) => {
                      const barH = pt.count === 0 ? 4 : Math.max(12, Math.round((pt.count / maxSeriesVal) * 110));
                      return (
                        <div key={i} className="adv-chart__bar-wrap" title={`${pt.label}: ${pt.count} navigation(s)`}>
                          <span className="adv-chart__val">{pt.count}</span>
                          <div
                            className="adv-chart__bar"
                            style={{
                              height: barH,
                              background: 'linear-gradient(180deg, #42a5f5 0%, #1565c0 100%)',
                            }}
                          />
                          <span className="adv-chart__label">{pt.shortLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Floor Activity & Accessibility Ratio */}
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title"><Layers size={16} /> Floor Activity &amp; Route Modes</span>
                </div>
                <div className="adv-card__body">
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#546e7a', marginBottom: 8 }}>
                      NAVIGATION TRAFFIC BY FLOOR
                    </div>
                    {(analytics?.floorActivity || []).map(fl => {
                      const maxF = Math.max(...(analytics?.floorActivity || []).map(x => x.count), 1);
                      const pct = Math.round((fl.count / maxF) * 100);
                      return (
                        <div key={fl.floor} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                          <span style={{ width: 65, fontSize: '0.8rem', fontWeight: 700, color: 'var(--navy)' }}>Floor {fl.floor}</span>
                          <div style={{ flex: 1, height: 14, background: '#edf4fc', borderRadius: 999, overflow: 'hidden' }}>
                            <div style={{
                              width: `${fl.count ? Math.max(6, pct) : 0}%`,
                              height: '100%',
                              background: 'linear-gradient(90deg, #0277bd, #42a5f5)',
                              borderRadius: 999,
                            }} />
                          </div>
                          <span style={{ width: 36, textAlign: 'right', fontSize: '0.8rem', fontWeight: 700, color: '#1565c0' }}>{fl.count}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ paddingTop: 12, borderTop: '1px solid #eef4fb' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                      <span style={{ color: '#1565c0' }}>🚶 Standard: {s.standardNavs ?? 0}</span>
                      <span style={{ color: '#2e7d32' }}>♿ Wheelchair: {s.wheelchairNavs ?? 0} ({wcPct}%)</span>
                    </div>
                    <div style={{ height: 10, borderRadius: 999, background: '#1565c0', overflow: 'hidden' }}>
                      <div style={{ width: `${wcPct}%`, height: '100%', background: '#4caf50', transition: 'width 0.4s ease' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Most Visited Departments + Most Searched Locations */}
            <div className="adv-grid-2" style={{ marginBottom: 20 }}>
              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title">🏥 Most Visited Hospital Departments</span>
                </div>
                <div className="adv-card__body">
                  {topDepts.length === 0 ? (
                    <div className="adv-empty"><div className="adv-empty__sub">No department navigation history yet</div></div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {topDepts.map((d, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 130, fontSize: '0.8rem', fontWeight: 700, color: 'var(--navy)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {d.name}
                          </div>
                          <div style={{ flex: 1, background: '#eef4fc', borderRadius: 8, height: 22, overflow: 'hidden' }}>
                            <div style={{
                              width: `${Math.max(10, Math.round((d.count / maxDeptVal) * 100))}%`,
                              height: '100%',
                              background: 'linear-gradient(90deg, #0d47a1, #42a5f5)',
                              borderRadius: 8,
                              display: 'flex', alignItems: 'center', paddingLeft: 8,
                            }}>
                              <span style={{ fontSize: '0.7rem', color: 'white', fontWeight: 700 }}>{d.count}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="adv-card" style={{ marginBottom: 0 }}>
                <div className="adv-card__head">
                  <span className="adv-card__title">🔍 Most Searched Hospital Locations</span>
                </div>
                <div className="adv-card__body">
                  {topLocs.length === 0 ? (
                    <div className="adv-empty"><div className="adv-empty__sub">No location searches recorded yet</div></div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {topLocs.map((l, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="badge badge-blue" style={{ fontSize: '0.68rem', minWidth: 34, justifyContent: 'center' }}>F{l.floor}</span>
                          <div style={{ width: 135, fontSize: '0.8rem', fontWeight: 700, color: 'var(--navy)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {l.name}
                          </div>
                          <div style={{ flex: 1, background: '#eef4fc', borderRadius: 8, height: 20, overflow: 'hidden' }}>
                            <div style={{
                              width: `${Math.max(10, Math.round((l.count / maxLocVal) * 100))}%`,
                              height: '100%',
                              background: 'linear-gradient(90deg, #00838f, #26c6da)',
                              borderRadius: 8,
                              display: 'flex', alignItems: 'center', paddingLeft: 8,
                            }}>
                              <span style={{ fontSize: '0.7rem', color: 'white', fontWeight: 700 }}>{l.count}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Hospital Activity Summary */}
            <div className="adv-card">
              <div className="adv-card__head">
                <span className="adv-card__title">📋 Hospital Activity Summary (Recent Navigations)</span>
                <Link to="/admin/nav-monitor" className="btn btn-sm btn-outline">Open Live Monitor →</Link>
              </div>
              <div className="adv-card__body" style={{ padding: 0 }}>
                {activity.length === 0 ? (
                  <div className="adv-empty"><div className="adv-empty__sub">No navigation activity recorded yet.</div></div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead>
                        <tr><th>From</th><th>Destination</th><th>Distance</th><th>Time</th><th>Mode</th><th>Visitor</th><th>Timestamp</th></tr>
                      </thead>
                      <tbody>
                        {activity.map((a, i) => (
                          <tr key={a._id || i}>
                            <td>{a.fromName || a.fromCode}</td>
                            <td><strong>{a.toName || a.toCode}</strong></td>
                            <td>{a.distance}m</td>
                            <td>{a.duration} min</td>
                            <td>{a.wheelchair ? <span className="badge badge-green">♿ Wheelchair</span> : <span className="badge badge-blue">🚶 Walking</span>}</td>
                            <td style={{ fontSize: '0.8rem', color: '#546e7a' }}>{a.user?.name || 'Guest Visitor'}</td>
                            <td style={{ fontSize: '0.76rem', color: '#90a4ae' }}>{new Date(a.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            {/* ── ACTIVE SESSIONS ── */}
            <div className="adv-card" style={{ marginTop: 20 }}>
              <div className="adv-card__head">
                <span className="adv-card__title">
                  🟢 Active Navigation Sessions
                  <span style={{ marginLeft: 10, background: '#e8f5e9', color: '#2e7d32', borderRadius: 20, padding: '2px 10px', fontSize: '0.78rem', fontWeight: 700 }}>
                    {activeSessions.count} Live
                  </span>
                </span>
                <button type="button" className="btn btn-sm btn-outline" onClick={loadSessions} disabled={sessionsLoading}>
                  <RefreshCw size={13} /> {sessionsLoading ? 'Refreshing…' : 'Refresh'} (auto 15s)
                </button>
              </div>
              <div className="adv-card__body" style={{ padding: 0 }}>
                {sessionsLoading && activeSessions.sessions.length === 0 ? (
                  <div className="loading-container" style={{ padding: 24 }}><div className="spinner" /></div>
                ) : activeSessions.sessions.length === 0 ? (
                  <div className="adv-empty" style={{ padding: '28px 20px' }}>
                    <div className="adv-empty__icon">🗺️</div>
                    <div className="adv-empty__title">No Active Sessions</div>
                    <div className="adv-empty__sub">When a user starts navigation, their session will appear here in real time.</div>
                  </div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Starting Point</th>
                          <th>Destination</th>
                          <th>Floor</th>
                          <th>Mode</th>
                          <th>Started At</th>
                          <th>Last Active</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeSessions.sessions.map((s, i) => (
                          <tr key={i}>
                            <td>
                              <strong>{s.userName}</strong>
                              {s.userEmail && s.userEmail !== '—' && (
                                <div style={{ fontSize: '0.72rem', color: '#90a4ae' }}>{s.userEmail}</div>
                              )}
                            </td>
                            <td>
                              <span className={`adv-badge ${s.userRole === 'admin' ? 'adv-badge--moderate' : 'adv-badge--resolved'}`}>
                                {s.userRole}
                              </span>
                            </td>
                            <td style={{ fontSize: '0.82rem' }}>{s.fromName || '—'}</td>
                            <td style={{ fontSize: '0.82rem', fontWeight: 600 }}>{s.toName || '—'}</td>
                            <td>{s.currentFloor}</td>
                            <td>{s.wheelchair ? <span className="adv-badge adv-badge--working">♿ Accessible</span> : <span className="adv-badge adv-badge--resolved">🚶 Walking</span>}</td>
                            <td style={{ fontSize: '0.75rem', color: '#90a4ae', whiteSpace: 'nowrap' }}>
                              {new Date(s.startedAt).toLocaleTimeString()}
                            </td>
                            <td style={{ fontSize: '0.75rem', color: '#90a4ae', whiteSpace: 'nowrap' }}>
                              {new Date(s.lastActivityAt).toLocaleTimeString()}
                            </td>
                            <td>
                              <span className="adv-badge adv-badge--working">🟢 Active</span>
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
        ) : (
          /* Integrated Hospital Directory & Contact Inbox (preserves all existing records without extra sidebar clutter) */
          <div className="adv-card">
            <div className="adv-card__head" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {[
                  { id: 'departments', label: `Departments (${departments.length})`, icon: <Building2 size={14} /> },
                  { id: 'doctors',     label: `Doctors (${doctors.length})`, icon: <Stethoscope size={14} /> },
                  { id: 'locations',   label: `Locations & Floors (${locations.length})`, icon: <MapPin size={14} /> },
                  { id: 'facilities',  label: `Facilities (${facilities.length})`, icon: <Layers size={14} /> },
                  { id: 'messages',    label: `Contact Inbox (${messages.length})`, icon: <Mail size={14} /> },
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    className={`btn btn-sm ${dirSection === t.id ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setDirSection(t.id)}
                  >
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>
              {dirSection === 'doctors' && (
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={() => setEditingDoctor({
                    name: '', specialization: '', department: '', floor: 1,
                    roomNumber: '', available: true, rating: 4.5, experience: 5, bio: '',
                  })}
                >
                  <Plus size={14} /> Add Doctor
                </button>
              )}
            </div>

            <div className="adv-card__body">
              {dirSection === 'departments' && (
                <div className="adv-device-grid">
                  {departments.map(d => (
                    <div key={d._id} className="adv-device-card">
                      <div className="adv-device-card__header">
                        <span className="adv-device-card__name">{d.name}</span>
                        <span className="badge badge-blue">Floor {d.floor}</span>
                      </div>
                      <div className="adv-device-card__body">
                        <p style={{ fontSize: '0.82rem', color: '#546e7a', marginBottom: 8 }}>{d.description}</p>
                        <div style={{ fontSize: '0.8rem', marginBottom: 8 }}><strong>Head:</strong> {d.headDoctor || '—'}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {(d.facilities || []).map((f, i) => <span key={i} className="badge badge-gray">{f}</span>)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {dirSection === 'doctors' && (
                <div className="adv-table-wrap">
                  <table className="adv-table">
                    <thead>
                      <tr><th>Name</th><th>Specialization</th><th>Department</th><th>Floor</th><th>Room</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {doctors.map(d => (
                        <tr key={d._id}>
                          <td><strong>{d.name}</strong></td>
                          <td>{d.specialization}</td>
                          <td>{d.department}</td>
                          <td>F{d.floor}</td>
                          <td>{d.roomNumber}</td>
                          <td><span className={`badge ${d.available ? 'badge-green' : 'badge-gray'}`}>{d.available ? 'Available' : 'Unavailable'}</span></td>
                          <td style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-sm btn-outline" style={{ padding: '4px 8px' }} onClick={() => setEditingDoctor({ ...d })}><Edit size={13} /></button>
                            <button type="button" className="btn btn-sm btn-danger" style={{ padding: '4px 8px' }} onClick={() => handleDeleteDoctor(d._id)}><Trash2 size={13} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {dirSection === 'locations' && (
                <>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                    {floors.map(f => (
                      <div key={f._id} style={{ flex: '1 1 220px', padding: 14, borderRadius: 12, background: '#f5f9ff', border: '1px solid #d5e6fb' }}>
                        <div style={{ fontWeight: 800, color: '#1565c0', fontSize: '0.9rem' }}>Floor {f.floorNumber} — {f.name}</div>
                        <div style={{ fontSize: '0.78rem', color: '#546e7a', marginTop: 4 }}>{f.description}</div>
                      </div>
                    ))}
                  </div>
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Floor</th><th>Coords</th><th>Accessible</th></tr></thead>
                      <tbody>
                        {locations.map(l => (
                          <tr key={l._id}>
                            <td><code>{l.code}</code></td>
                            <td><strong>{l.name}</strong></td>
                            <td><span className="badge badge-blue">{l.type}</span></td>
                            <td>F{l.floor}</td>
                            <td style={{ fontSize: '0.78rem', color: '#78909c' }}>{l.x}, {l.y}</td>
                            <td>{l.accessible ? <CheckCircle size={15} color="#2e7d32" /> : <XCircle size={15} color="#d32f2f" />}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {dirSection === 'facilities' && (
                <div className="adv-table-wrap">
                  <table className="adv-table">
                    <thead><tr><th>Name</th><th>Type</th><th>Floor</th><th>Location Code</th><th>Hours</th><th>Contact</th></tr></thead>
                    <tbody>
                      {facilities.map(f => (
                        <tr key={f._id}>
                          <td><strong>{f.name}</strong></td>
                          <td><span className="badge badge-blue">{f.type}</span></td>
                          <td>F{f.floor}</td>
                          <td><code>{f.locationCode}</code></td>
                          <td>{f.operatingHours || '—'}</td>
                          <td>{f.contact || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {dirSection === 'messages' && (
                messages.length === 0 ? (
                  <div className="adv-empty"><div className="adv-empty__sub">No contact messages received.</div></div>
                ) : (
                  <div className="adv-table-wrap">
                    <table className="adv-table">
                      <thead><tr><th>Sender</th><th>Subject</th><th>Message</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody>
                        {messages.map(m => (
                          <tr key={m._id}>
                            <td><strong>{m.name}</strong><div style={{ fontSize: '0.74rem', color: '#78909c' }}>{m.email}</div></td>
                            <td>{m.subject}</td>
                            <td style={{ maxWidth: 260, fontSize: '0.8rem' }}>{m.message}</td>
                            <td><span className={`badge ${m.status === 'new' ? 'badge-blue' : m.status === 'read' ? 'badge-green' : 'badge-orange'}`}>{m.status}</span></td>
                            <td style={{ display: 'flex', gap: 6 }}>
                              {m.status === 'new' && (
                                <button type="button" className="btn btn-sm btn-outline" onClick={() => handleMsgStatus(m._id, 'read')}>Read</button>
                              )}
                              {m.status !== 'replied' && (
                                <button type="button" className="btn btn-sm btn-success" onClick={() => handleMsgStatus(m._id, 'replied')}>Replied</button>
                              )}
                              <button type="button" className="btn btn-sm btn-danger" onClick={() => handleMsgDelete(m._id)}><Trash2 size={13} /></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={!!editingDoctor} onClose={() => setEditingDoctor(null)} title={editingDoctor?._id ? 'Edit Doctor' : 'Add Doctor'}>
        {editingDoctor && (
          <DoctorForm doctor={editingDoctor} onSave={handleSaveDoctor} onCancel={() => setEditingDoctor(null)} />
        )}
      </Modal>
    </div>
  );
}

function DoctorForm({ doctor, onSave, onCancel }) {
  const [form, setForm] = useState({ ...doctor });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Full Name *</label>
          <input className="form-input" value={form.name} onChange={e => set('name', e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Specialization *</label>
          <input className="form-input" value={form.specialization} onChange={e => set('specialization', e.target.value)} />
        </div>
      </div>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Department *</label>
          <select className="form-select" value={form.department} onChange={e => set('department', e.target.value)}>
            <option value="">Select department</option>
            {['Emergency', 'Cardiology', 'Neurology', 'Surgery', 'Orthopedics', 'General Medicine'].map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Floor &amp; Room</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <select className="form-select" value={form.floor} onChange={e => set('floor', Number(e.target.value))}>
              <option value={1}>Floor 1</option>
              <option value={2}>Floor 2</option>
              <option value={3}>Floor 3</option>
            </select>
            <input className="form-input" value={form.roomNumber} onChange={e => set('roomNumber', e.target.value)} placeholder="Room" />
          </div>
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Availability</label>
        <select className="form-select" value={String(form.available)} onChange={e => set('available', e.target.value === 'true')}>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </select>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => onSave(form)}>Save Doctor</button>
        <button type="button" className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
