import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, Stethoscope, Calendar, MapPin, TrendingUp,
  Ban, Activity, Building2, QrCode, Shield, Layers,
  RefreshCw, Plus, Trash2, Edit, CheckCircle, XCircle,
  Mail, Search, Eye, MessageSquare
} from 'lucide-react';
import { getAdminStats, getActivity, getUsers, updateUserRole } from '../api/admin';
import { getPathways, blockPathway, unblockPathway } from '../api/pathways';
import { getDoctors, createDoctor, updateDoctor, deleteDoctor } from '../api/doctors';
import { getLocations } from '../api/locations';
import { getQRCodes, generateQR } from '../api/qrcodes';
import { getDepartments } from '../api/departments';
import { getFloors } from '../api/floors';
import { getMessages, updateMessageStatus, deleteMessage } from '../api/contact';
import Modal from '../components/Modal';
import { useToastContext } from '../context/ToastContext';
import './AdminDashboard.css';

const TABS = [
  { id: 'overview',    label: '📊 Overview' },
  { id: 'doctors',     label: '👨‍⚕️ Doctors' },
  { id: 'locations',   label: '📍 Locations' },
  { id: 'pathways',    label: '🛤️ Pathways' },
  { id: 'departments', label: '🏥 Departments' },
  { id: 'floors',      label: '🏢 Floors' },
  { id: 'qrcodes',     label: '📱 QR Codes' },
  { id: 'messages',    label: '✉️ Messages' },
  { id: 'activity',    label: '📈 Activity' },
  { id: 'users',       label: '👥 Users' },
];

export default function AdminDashboard() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [users, setUsers] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [locations, setLocations] = useState([]);
  const [qrcodes, setQrcodes] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [floors, setFloors] = useState([]);
  const [messages, setMessages] = useState([]);
  const [msgSearch, setMsgSearch] = useState('');
  const [msgFilter, setMsgFilter] = useState('all');
  const [msgSort, setMsgSort] = useState('newest');
  const [viewMsg, setViewMsg] = useState(null);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [loadingTab, setLoadingTab] = useState(false);
  const { showToast } = useToastContext();

  const loadTab = useCallback(async (t) => {
    setLoadingTab(true);
    try {
      if (t === 'overview')    setStats((await getAdminStats()).data);
      if (t === 'activity')    setActivity((await getActivity()).data);
      if (t === 'users')       setUsers((await getUsers()).data);
      if (t === 'pathways')    setPathways((await getPathways()).data);
      if (t === 'doctors')     setDoctors((await getDoctors()).data);
      if (t === 'locations')   setLocations((await getLocations()).data);
      if (t === 'qrcodes') {
        setQrcodes((await getQRCodes()).data);
        setLocations((await getLocations()).data);
      }
      if (t === 'departments') setDepartments((await getDepartments()).data);
      if (t === 'floors')      setFloors((await getFloors()).data);
      if (t === 'messages') {
        const params = {};
        if (msgFilter !== 'all') params.status = msgFilter;
        params.sort = msgSort;
        setMessages((await getMessages(params)).data);
      }
    } catch (e) {
      showToast('Failed to load data', 'error');
    } finally {
      setLoadingTab(false);
    }
  }, [showToast]);

  useEffect(() => { loadTab(tab); }, [tab, loadTab]);

  /* ---- Pathway block/unblock ---- */
  const toggleBlock = async (pw) => {
    try {
      if (pw.blocked) await unblockPathway(pw._id);
      else await blockPathway(pw._id);
      setPathways(ps => ps.map(p => p._id === pw._id ? { ...p, blocked: !pw.blocked } : p));
      showToast(pw.blocked ? '✅ Pathway unblocked — routes will update' : '🚫 Pathway blocked — A* will reroute', pw.blocked ? 'success' : 'warning');
    } catch { showToast('Failed to update pathway', 'error'); }
  };

  /* ---- User role change ---- */
  const handleRoleChange = async (userId, role) => {
    try {
      await updateUserRole(userId, role);
      setUsers(us => us.map(u => u._id === userId ? { ...u, role } : u));
      showToast(`Role updated to ${role}`, 'success');
    } catch { showToast('Failed to change role', 'error'); }
  };

  /* ---- QR generation ---- */
  const handleGenerateQR = async (loc) => {
    try {
      await generateQR(loc._id);
      setQrcodes((await getQRCodes()).data);
      showToast(`QR code generated for ${loc.name}`, 'success');
    } catch { showToast('Failed to generate QR', 'error'); }
  };

  /* ---- Message actions ---- */
  const loadMessages = async () => {
    try {
      const params = {};
      if (msgFilter !== 'all') params.status = msgFilter;
      params.sort = msgSort;
      setMessages((await getMessages(params)).data);
    } catch { showToast('Failed to load messages', 'error'); }
  };

  const handleMsgStatus = async (id, status) => {
    try {
      const updated = await updateMessageStatus(id, status);
      setMessages(ms => ms.map(m => m._id === id ? updated.data : m));
      if (viewMsg?._id === id) setViewMsg(updated.data);
      showToast(`Message marked as ${status}`, 'success');
    } catch { showToast('Failed to update status', 'error'); }
  };

  const handleMsgDelete = async (id) => {
    if (!window.confirm('Delete this message permanently?')) return;
    try {
      await deleteMessage(id);
      setMessages(ms => ms.filter(m => m._id !== id));
      if (viewMsg?._id === id) setViewMsg(null);
      showToast('Message deleted', 'info');
    } catch { showToast('Failed to delete message', 'error'); }
  };

  /* ---- Doctor save ---- */
  const handleSaveDoctor = async (doc) => {
    try {
      if (doc._id) await updateDoctor(doc._id, doc);
      else await createDoctor(doc);
      setEditingDoctor(null);
      setDoctors((await getDoctors()).data);
      showToast('Doctor saved successfully', 'success');
    } catch (e) { showToast(e.response?.data?.message || 'Failed to save doctor', 'error'); }
  };

  const handleDeleteDoctor = async (id) => {
    if (!window.confirm('Delete this doctor? This cannot be undone.')) return;
    try {
      await deleteDoctor(id);
      setDoctors(ds => ds.filter(d => d._id !== id));
      showToast('Doctor deleted', 'info');
    } catch { showToast('Failed to delete doctor', 'error'); }
  };

  /* ---- Stat cards ---- */
  const statCards = stats ? [
    { icon: <Users size={20} />,      label: 'Users',              value: stats.users,          color: '#1565c0' },
    { icon: <Stethoscope size={20} />, label: 'Doctors',            value: stats.doctors,        color: '#00695c' },
    { icon: <Calendar size={20} />,   label: 'Appointments',       value: stats.appointments,   color: '#6a1b9a' },
    { icon: <MapPin size={20} />,     label: 'Locations',          value: stats.locations,      color: '#e65100' },
    { icon: <TrendingUp size={20} />, label: 'Total Navigations',  value: stats.navigations,    color: '#2e7d32' },
    { icon: <Activity size={20} />,   label: "Today's Navigations",value: stats.todayNavs,      color: '#0288d1' },
    { icon: <Ban size={20} />,        label: 'Blocked Pathways',   value: stats.blockedPathways,color: '#d32f2f' },
    { icon: <Building2 size={20} />,  label: 'Total Pathways',     value: stats.pathways,       color: '#37474f' },
  ] : [];

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{ background: 'linear-gradient(135deg, #263238, #37474f)' }}>
        <div className="container">
          <div className="page-header-title"><Shield size={22} /> Admin Dashboard</div>
          <div className="page-header-subtitle">Full control over hospital locations, doctors, pathways, QR codes and navigation activity</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container-wide">

          {/* Tabs */}
          <div className="admin__tabs">
            {TABS.map(t => (
              <button
                key={t.id}
                className={`admin__tab${tab === t.id ? ' admin__tab--active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loadingTab && (
            <div className="loading-container" style={{ padding: 40 }}>
              <div className="spinner" />
              <p>Loading...</p>
            </div>
          )}

          {/* ---- OVERVIEW ---- */}
          {tab === 'overview' && !loadingTab && (
            <div>
              <div className="admin__stats">
                {statCards.map((s, i) => (
                  <div key={i} className="admin__stat-card" style={{ '--sc': s.color }}>
                    <div className="admin__stat-icon">{s.icon}</div>
                    <div>
                      <span className="admin__stat-val">{s.value ?? '—'}</span>
                      <span className="admin__stat-label">{s.label}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="alert alert-info" style={{ marginTop: 24 }}>
                <strong>💡 Quick actions:</strong> Use the tabs above to manage doctors, block/unblock pathways, generate QR codes, or view navigation activity.
              </div>
            </div>
          )}

          {/* ---- DOCTORS ---- */}
          {tab === 'doctors' && !loadingTab && (
            <div>
              <div className="admin__toolbar">
                <h3>Manage Doctors ({doctors.length})</h3>
                <button className="btn btn-primary btn-sm" onClick={() => setEditingDoctor({
                  name: '', specialization: '', department: '', floor: 1,
                  roomNumber: '', available: true, rating: 4.5, experience: 5, bio: ''
                })}>
                  <Plus size={16} /> Add Doctor
                </button>
              </div>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead>
                    <tr>
                      <th>Name</th><th>Specialization</th><th>Department</th>
                      <th>Floor</th><th>Room</th><th>Rating</th><th>Status</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doctors.map(d => (
                      <tr key={d._id}>
                        <td><strong>{d.name}</strong></td>
                        <td>{d.specialization}</td>
                        <td>{d.department}</td>
                        <td>{d.floor}</td>
                        <td>{d.roomNumber}</td>
                        <td>⭐ {d.rating}</td>
                        <td>
                          <span className={`badge ${d.available ? 'badge-green' : 'badge-gray'}`}>
                            {d.available ? 'Available' : 'Unavailable'}
                          </span>
                        </td>
                        <td>
                          <button className="admin__icon-btn" onClick={() => setEditingDoctor({...d})} title="Edit"><Edit size={15} /></button>
                          <button className="admin__icon-btn admin__icon-btn--danger" onClick={() => handleDeleteDoctor(d._id)} title="Delete"><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ---- LOCATIONS ---- */}
          {tab === 'locations' && !loadingTab && (
            <div>
              <div className="admin__toolbar">
                <h3>Hospital Locations ({locations.length})</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[1,2,3].map(f => (
                    <span key={f} className="badge badge-blue">Floor {f}: {locations.filter(l => l.floor === f).length}</span>
                  ))}
                </div>
              </div>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead>
                    <tr><th>Code</th><th>Name</th><th>Type</th><th>Floor</th><th>Coords</th><th>Accessible</th><th>QR</th></tr>
                  </thead>
                  <tbody>
                    {locations.map(l => (
                      <tr key={l._id}>
                        <td><code style={{ fontSize: '0.8rem', background: '#f0f4f8', padding: '2px 6px', borderRadius: 4 }}>{l.code}</code></td>
                        <td><strong>{l.name}</strong></td>
                        <td><span className="badge badge-blue" style={{ fontSize: '0.72rem' }}>{l.type}</span></td>
                        <td>{l.floor}</td>
                        <td style={{ fontSize: '0.78rem', color: '#90a4ae' }}>{l.x},{l.y}</td>
                        <td>{l.accessible ? <CheckCircle size={16} color="#2e7d32" /> : <XCircle size={16} color="#d32f2f" />}</td>
                        <td>{l.qrCode ? '✅' : <span style={{ color: '#90a4ae' }}>—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ---- PATHWAYS (block/unblock) ---- */}
          {tab === 'pathways' && !loadingTab && (
            <div>
              <div className="admin__toolbar">
                <h3>Manage Pathways ({pathways.length})</h3>
                <span className="badge badge-red">{pathways.filter(p => p.blocked).length} blocked</span>
              </div>
              <div className="alert alert-info" style={{ marginBottom: 16 }}>
                💡 Blocking a corridor immediately affects A* routing — all future route requests will automatically avoid blocked paths and find alternatives.
              </div>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead>
                    <tr><th>From</th><th>To</th><th>Distance</th><th>Type</th><th>Accessible</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {pathways.map(pw => (
                      <tr key={pw._id} className={pw.blocked ? 'admin__row--blocked' : ''}>
                        <td>{pw.from?.name || pw.from}</td>
                        <td>{pw.to?.name || pw.to}</td>
                        <td>{pw.distance}m</td>
                        <td><span className="badge badge-blue" style={{ fontSize: '0.72rem' }}>{pw.type}</span></td>
                        <td>{pw.accessible ? '♿ Yes' : '🚫 No'}</td>
                        <td>
                          <span className={`badge ${pw.blocked ? 'badge-red' : 'badge-green'}`}>
                            {pw.blocked ? '🚫 Blocked' : '✅ Open'}
                          </span>
                        </td>
                        <td>
                          <button
                            className={`btn btn-sm ${pw.blocked ? 'btn-success' : 'btn-danger'}`}
                            onClick={() => toggleBlock(pw)}
                          >
                            {pw.blocked ? 'Unblock' : 'Block'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ---- DEPARTMENTS ---- */}
          {tab === 'departments' && !loadingTab && (
            <div>
              <div className="admin__toolbar"><h3>Departments ({departments.length})</h3></div>
              <div className="admin__cards-grid">
                {departments.map(d => (
                  <div key={d._id} className="admin__dept-card">
                    <div className="admin__dept-header">
                      <h4>{d.name}</h4>
                      <span className="badge badge-blue">Floor {d.floor}</span>
                    </div>
                    <p>{d.description}</p>
                    <p><strong>Head:</strong> {d.headDoctor || '—'}</p>
                    <div className="admin__dept-facilities">
                      {(d.facilities || []).map((f, i) => (
                        <span key={i} className="badge badge-gray">{f}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---- FLOORS ---- */}
          {tab === 'floors' && !loadingTab && (
            <div>
              <div className="admin__toolbar"><h3>Hospital Floors</h3></div>
              <div className="admin__cards-grid">
                {floors.map(f => (
                  <div key={f._id} className="admin__floor-card">
                    <div className="admin__floor-num">F{f.floorNumber}</div>
                    <div>
                      <h4>{f.name}</h4>
                      <p>{f.description}</p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                        {(f.departments || []).map((d, i) => (
                          <span key={i} className="badge badge-blue">{d}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---- QR CODES ---- */}
          {tab === 'qrcodes' && !loadingTab && (
            <div>
              <div className="admin__toolbar">
                <h3>QR Codes ({qrcodes.length} generated)</h3>
              </div>

              {/* Generated QRs */}
              {qrcodes.length > 0 && (
                <div className="admin__qr-list">
                  {qrcodes.slice(0, 12).map(qr => (
                    <div key={qr._id} className="admin__qr-item">
                      {qr.imageUrl && <img src={qr.imageUrl} alt={qr.location?.name} />}
                      <p>{qr.location?.name}</p>
                      <small>Floor {qr.location?.floor}</small>
                      {qr.imageUrl && (
                        <a href={qr.imageUrl} download={`qr-${qr.location?.code}.png`} className="btn btn-sm btn-outline" style={{ marginTop: 6 }}>
                          ⬇ Download
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Generate for ungenerated locations */}
              <div className="admin__toolbar" style={{ marginTop: 24 }}>
                <h4>Generate QR for Location</h4>
              </div>
              <div className="admin__qr-gen">
                {locations
                  .filter(l => l.type !== 'corridor')
                  .map(loc => (
                    <button
                      key={loc._id}
                      className={`btn btn-sm ${loc.qrCode ? 'btn-success' : 'btn-outline'}`}
                      onClick={() => handleGenerateQR(loc)}
                      title={loc.qrCode ? 'Regenerate QR' : 'Generate QR'}
                    >
                      <QrCode size={13} /> {loc.name}
                      {loc.qrCode && <span style={{ marginLeft: 4 }}>✓</span>}
                    </button>
                  ))
                }
              </div>
            </div>
          )}

          {/* ---- MESSAGES (contact inbox) ---- */}
          {tab === 'messages' && !loadingTab && (
            <div>
              <div className="admin__toolbar">
                <h3>Contact Inbox ({messages.length} messages)</h3>
                <button className="btn btn-sm btn-outline" onClick={loadMessages}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>

              {/* Filters */}
              <div className="admin__msg-filters">
                <div className="admin__msg-search">
                  <Search size={15} />
                  <input
                    className="form-input"
                    placeholder="Search by name, email or subject..."
                    value={msgSearch}
                    onChange={e => setMsgSearch(e.target.value)}
                    style={{ paddingLeft: 32 }}
                  />
                </div>
                <select className="form-select" style={{ width: 'auto' }} value={msgFilter} onChange={e => { setMsgFilter(e.target.value); }}>
                  <option value="all">All Status</option>
                  <option value="new">New</option>
                  <option value="read">Read</option>
                  <option value="replied">Replied</option>
                </select>
                <select className="form-select" style={{ width: 'auto' }} value={msgSort} onChange={e => setMsgSort(e.target.value)}>
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
                <button className="btn btn-sm btn-primary" onClick={loadMessages}>Apply</button>
              </div>

              {messages.length === 0 ? (
                <div className="alert alert-info">No messages found.</div>
              ) : (
                <div className="admin__table-wrap">
                  <table className="admin__table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Subject</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {messages
                        .filter(m => {
                          if (!msgSearch) return true;
                          const q = msgSearch.toLowerCase();
                          return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q);
                        })
                        .map(msg => (
                          <tr key={msg._id} className={msg.status === 'new' ? 'admin__row--new-msg' : ''}>
                            <td><strong>{msg.name}</strong></td>
                            <td style={{ fontSize: '0.82rem' }}>{msg.email}</td>
                            <td>{msg.subject}</td>
                            <td style={{ fontSize: '0.78rem', color: '#90a4ae', whiteSpace: 'nowrap' }}>
                              {new Date(msg.submittedAt).toLocaleString()}
                            </td>
                            <td>
                              <span className={`badge ${msg.status === 'new' ? 'badge-blue' : msg.status === 'read' ? 'badge-green' : 'badge-orange'}`}>
                                {msg.status === 'new' ? '🆕 New' : msg.status === 'read' ? '✅ Read' : '↩️ Replied'}
                              </span>
                            </td>
                            <td>
                              <button className="admin__icon-btn" title="View full message" onClick={() => { setViewMsg(msg); if (msg.status === 'new') handleMsgStatus(msg._id, 'read'); }}>
                                <Eye size={15} />
                              </button>
                              {msg.status !== 'replied' && (
                                <button className="admin__icon-btn" title="Mark as replied" onClick={() => handleMsgStatus(msg._id, 'replied')}>
                                  <MessageSquare size={15} />
                                </button>
                              )}
                              <button className="admin__icon-btn admin__icon-btn--danger" title="Delete" onClick={() => handleMsgDelete(msg._id)}>
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ---- ACTIVITY ---- */}
          {tab === 'activity' && !loadingTab && (
            <div>
              <div className="admin__toolbar">
                <h3>Navigation Activity ({activity.length} records)</h3>
                <button className="btn btn-sm btn-outline" onClick={() => loadTab('activity')}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
              {activity.length === 0 ? (
                <div className="alert alert-info">No navigation activity recorded yet.</div>
              ) : (
                <div className="admin__activity">
                  {activity.map(a => (
                    <div key={a._id} className="admin__activity-item">
                      <div className="admin__activity-route">
                        <span className="admin__activity-from">{a.fromName || a.fromCode}</span>
                        <span className="admin__activity-arrow">→</span>
                        <span className="admin__activity-to">{a.toName || a.toCode}</span>
                      </div>
                      <div className="admin__activity-meta">
                        <span>📏 {a.distance}m</span>
                        <span>⏱ {a.duration}min</span>
                        {a.wheelchair && <span>♿</span>}
                        <span>👤 {a.user?.name || 'Anonymous'}</span>
                        <span>🕐 {new Date(a.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---- USERS ---- */}
          {tab === 'users' && !loadingTab && (
            <div>
              <div className="admin__toolbar"><h3>Registered Users ({users.length})</h3></div>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Joined</th><th>Change Role</th></tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id}>
                        <td><strong>{u.name}</strong></td>
                        <td>{u.email}</td>
                        <td>{u.phone || '—'}</td>
                        <td>
                          <span className={`badge ${u.role === 'admin' ? 'badge-orange' : 'badge-blue'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: '#90a4ae' }}>
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          <select
                            className="form-select"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: '0.82rem' }}
                            value={u.role}
                            onChange={e => handleRoleChange(u._id, e.target.value)}
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Doctor edit/add modal */}
      <Modal
        isOpen={!!editingDoctor}
        onClose={() => setEditingDoctor(null)}
        title={editingDoctor?._id ? '✏️ Edit Doctor' : '➕ Add New Doctor'}
        size="md"
      >
        {editingDoctor && (
          <DoctorForm
            doctor={editingDoctor}
            onSave={handleSaveDoctor}
            onCancel={() => setEditingDoctor(null)}
          />
        )}
      </Modal>

      {/* View message modal */}
      <Modal
        isOpen={!!viewMsg}
        onClose={() => setViewMsg(null)}
        title="✉️ Message Details"
        size="md"
      >
        {viewMsg && (
          <div className="admin__msg-detail">
            <div className="admin__msg-meta">
              <div><strong>From:</strong> {viewMsg.name}</div>
              <div><strong>Email:</strong> {viewMsg.email}</div>
              <div><strong>Subject:</strong> {viewMsg.subject}</div>
              <div><strong>Date:</strong> {new Date(viewMsg.submittedAt).toLocaleString()}</div>
              <div>
                <strong>Status:</strong>
                <span className={`badge ${viewMsg.status === 'new' ? 'badge-blue' : viewMsg.status === 'read' ? 'badge-green' : 'badge-orange'}`} style={{ marginLeft: 8 }}>
                  {viewMsg.status}
                </span>
              </div>
            </div>
            <div className="admin__msg-body">
              <strong>Message:</strong>
              <p>{viewMsg.message}</p>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              {viewMsg.status !== 'replied' && (
                <button className="btn btn-primary btn-sm" onClick={() => handleMsgStatus(viewMsg._id, 'replied')}>
                  ↩️ Mark as Replied
                </button>
              )}
              <button className="btn btn-danger btn-sm" onClick={() => { handleMsgDelete(viewMsg._id); setViewMsg(null); }}>
                <Trash2 size={14} /> Delete
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => setViewMsg(null)}>Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ---- Doctor Form Component ---- */
function DoctorForm({ doctor, onSave, onCancel }) {
  const [form, setForm] = useState({ ...doctor });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div>
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Full Name *</label>
          <input className="form-input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Dr. First Last" />
        </div>
        <div className="form-group">
          <label className="form-label">Specialization *</label>
          <input className="form-input" value={form.specialization} onChange={e => set('specialization', e.target.value)} placeholder="e.g. Cardiologist" />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Department *</label>
        <select className="form-select" value={form.department} onChange={e => set('department', e.target.value)}>
          <option value="">— Select department —</option>
          {['Emergency','Cardiology','Neurology','Surgery','Orthopedics','General Medicine'].map(d => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Floor</label>
          <select className="form-select" value={form.floor} onChange={e => set('floor', Number(e.target.value))}>
            <option value={1}>Floor 1 — Ground</option>
            <option value={2}>Floor 2 — First</option>
            <option value={3}>Floor 3 — Second</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Room Number</label>
          <input className="form-input" value={form.roomNumber} onChange={e => set('roomNumber', e.target.value)} placeholder="e.g. 201" />
        </div>
      </div>

      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Experience (years)</label>
          <input className="form-input" type="number" min="0" max="60" value={form.experience} onChange={e => set('experience', Number(e.target.value))} />
        </div>
        <div className="form-group">
          <label className="form-label">Rating (1–5)</label>
          <input className="form-input" type="number" min="1" max="5" step="0.1" value={form.rating} onChange={e => set('rating', Number(e.target.value))} />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Availability</label>
        <select className="form-select" value={String(form.available)} onChange={e => set('available', e.target.value === 'true')}>
          <option value="true">✅ Available</option>
          <option value="false">❌ Unavailable</option>
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Biography</label>
        <textarea className="form-textarea" rows={3} value={form.bio} onChange={e => set('bio', e.target.value)} placeholder="Short professional bio..." />
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button
          className="btn btn-primary"
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => onSave(form)}
          disabled={!form.name || !form.specialization || !form.department}
        >
          💾 Save Doctor
        </button>
        <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
