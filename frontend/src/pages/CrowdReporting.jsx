import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert, Send, Upload, X, CheckCircle, Clock,
  AlertTriangle, FileText, MapPin, Users, Bell, RefreshCw, Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getProfile } from '../api/auth';
import { getLocations } from '../api/locations';
import { submitCrowdReport, getMyCrowdReports } from '../api/crowd';
import { getMyNotifications, markAllNotificationsRead } from '../api/notifications';
import { useToastContext } from '../context/ToastContext';
import './CrowdReporting.css';

const LEVEL_OPTIONS = [
  { value: 'low', label: 'Low — Normal flow' },
  { value: 'medium', label: 'Medium — Moderate crowding' },
  { value: 'high', label: 'High — Heavy congestion' },
  { value: 'critical', label: 'Critical — Immediate attention needed' },
];

const STATUS_META = {
  pending:      { label: 'Pending',      cls: 'badge-orange', icon: <Clock size={12} /> },
  under_review: { label: 'Under Review', cls: 'badge-blue',   icon: <AlertTriangle size={12} /> },
  in_progress:  { label: 'In Progress',  cls: 'badge-blue',   icon: <AlertTriangle size={12} /> },
  resolved:     { label: 'Resolved',     cls: 'badge-green',  icon: <CheckCircle size={12} /> },
  rejected:     { label: 'Rejected',     cls: 'badge-red',    icon: <X size={12} /> },
};

const LEVEL_BADGE = {
  low: 'badge-green',
  medium: 'badge-orange',
  moderate: 'badge-orange',
  high: 'badge-red',
  critical: 'badge-red',
};

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function CrowdReporting() {
  const { user } = useAuth();
  const { showToast } = useToastContext();

  const [profile, setProfile] = useState(user);
  const [locations, setLocations] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [notifications, setNotifications] = useState({ unreadCount: 0, items: [] });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    location: '',
    crowdLevel: 'medium',
    personCount: '',
    description: '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const isAuthorizedReporter = ['staff', 'security', 'admin'].includes(profile?.role);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profRes, locRes] = await Promise.all([getProfile(), getLocations()]);
      setProfile(profRes.data);
      setLocations(locRes.data || []);

      if (['staff', 'security', 'admin'].includes(profRes.data?.role)) {
        const [repRes, notifRes] = await Promise.all([
          getMyCrowdReports(),
          getMyNotifications(),
        ]);
        setMyReports(repRes.data || []);
        setNotifications(notifRes.data || { unreadCount: 0, items: [] });
      }
    } catch {
      showToast('Failed to load reporting workspace', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { loadData(); }, [loadData]);

  // Auto-refresh when user returns to this tab (e.g. after Admin updates a report)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadData();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadData]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrors(er => ({ ...er, photo: 'Only JPG, PNG, or WEBP images are allowed.' }));
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrors(er => ({ ...er, photo: 'Image must be 2 MB or smaller.' }));
      e.target.value = '';
      return;
    }
    setErrors(er => ({ ...er, photo: '' }));
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
    setErrors(er => ({ ...er, photo: '' }));
  };

  const validate = () => {
    const e = {};
    if (!form.location) e.location = 'Please select a hospital location.';
    if (!form.crowdLevel) e.crowdLevel = 'Please select a crowd level.';
    const cnt = Number(form.personCount);
    if (form.personCount === '' || Number.isNaN(cnt) || cnt < 0) {
      e.personCount = 'Enter a valid approximate people count (0 or higher).';
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      e.description = 'Please describe the crowd or incident situation (min 5 characters).';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitSuccess('');
    setSubmitError('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      const loc = locations.find(l => l.code === form.location);
      const fd = new FormData();
      fd.append('location', form.location);
      fd.append('floor', String(loc?.floor || 1));
      fd.append('crowdLevel', form.crowdLevel);
      fd.append('personCount', String(Number(form.personCount)));
      fd.append('description', form.description.trim());
      fd.append('source', 'manual');
      if (photoFile) fd.append('photo', photoFile);

      const res = await submitCrowdReport(fd);
      setSubmitSuccess(`Report ${res.data.reportId || ''} submitted successfully and sent to Admin.`);
      showToast('Crowd report submitted to Admin', 'success');
      setForm({ location: '', crowdLevel: 'medium', personCount: '', description: '' });
      clearPhoto();
      setErrors({});
      await loadData();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to submit report. Please try again.';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications(n => ({ ...n, unreadCount: 0, items: n.items.map(i => ({ ...i, read: true })) }));
    } catch {}
  };

  const roleDisplay = profile?.role === 'security'
    ? 'Security'
    : profile?.role === 'staff'
    ? 'Staff'
    : profile?.role === 'admin'
    ? 'Admin'
    : 'Visitor';

  return (
    <div className="crp page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldAlert size={26} /> Crowd &amp; Incident Reporting
          </div>
          <div className="page-header-subtitle">
            Report hospital crowding or safety incidents directly to the Admin Control Centre and track responses
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          {loading ? (
            <div className="loading-container"><div className="spinner" /><p>Loading reporting portal…</p></div>
          ) : !isAuthorizedReporter ? (
            <div className="card crp__restricted">
              <div className="crp__restricted-icon"><Lock size={34} /></div>
              <h2>Staff &amp; Security Access Required</h2>
              <p>
                Crowd &amp; Incident Reporting is restricted to authorized Hospital <strong>Staff</strong> and <strong>Security</strong> accounts to keep reporter identities verified.
              </p>
              <p style={{ fontSize: '0.88rem', color: '#607d8b' }}>
                Signed in as: <strong>{profile?.name}</strong> ({profile?.role})
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 12 }}>
                <Link to="/dashboard" className="btn btn-outline">Back to Dashboard</Link>
                <Link to="/login" className="btn btn-primary">Sign In as Staff / Security</Link>
              </div>
            </div>
          ) : (
            <div className="crp__grid">
              {/* Left: Reporting Form */}
              <div className="card crp__card">
                <div className="crp__card-head">
                  <h3><FileText size={18} /> Submit New Crowd / Incident Report</h3>
                  <span className="badge badge-blue">{roleDisplay} Verified</span>
                </div>

                <form onSubmit={handleSubmit} className="crp__form" noValidate>
                  {submitSuccess && <div className="alert alert-success">{submitSuccess}</div>}
                  {submitError && <div className="alert alert-error">{submitError}</div>}

                  {/* Verified Reporter Identity (read-only from logged-in account) */}
                  <div className="crp__identity-box">
                    <div className="crp__identity-title">Verified Reporter Identity (Auto-filled from Account)</div>
                    <div className="crp__identity-grid">
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Reporter Name</label>
                        <input className="form-input crp__readonly" value={profile?.name || ''} readOnly />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Staff / Security ID</label>
                        <input
                          className="form-input crp__readonly"
                          value={profile?.staffId || (profile?.role === 'admin' ? 'ADM-001' : 'Not Assigned')}
                          readOnly
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Role</label>
                        <input className="form-input crp__readonly" value={roleDisplay} readOnly />
                      </div>
                    </div>
                  </div>

                  <div className="grid-2" style={{ gap: 16 }}>
                    <div className="form-group">
                      <label className="form-label"><MapPin size={14} /> Hospital Location *</label>
                      <select
                        className={`form-select${errors.location ? ' error' : ''}`}
                        value={form.location}
                        onChange={e => {
                          setForm(f => ({ ...f, location: e.target.value }));
                          setErrors(er => ({ ...er, location: '' }));
                        }}
                      >
                        <option value="">— Select Hospital Location —</option>
                        {[1, 2, 3].map(fl => (
                          <optgroup key={fl} label={`Floor ${fl}`}>
                            {locations.filter(l => l.floor === fl).map(l => (
                              <option key={l.code} value={l.code}>
                                {l.name} ({l.type})
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      {errors.location && <div className="form-error">{errors.location}</div>}
                    </div>

                    <div className="form-group">
                      <label className="form-label"><AlertTriangle size={14} /> Crowd Level *</label>
                      <select
                        className={`form-select${errors.crowdLevel ? ' error' : ''}`}
                        value={form.crowdLevel}
                        onChange={e => {
                          setForm(f => ({ ...f, crowdLevel: e.target.value }));
                          setErrors(er => ({ ...er, crowdLevel: '' }));
                        }}
                      >
                        {LEVEL_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      {errors.crowdLevel && <div className="form-error">{errors.crowdLevel}</div>}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label"><Users size={14} /> Approximate Number of People *</label>
                    <input
                      type="number"
                      min="0"
                      max="5000"
                      className={`form-input${errors.personCount ? ' error' : ''}`}
                      placeholder="e.g. 35"
                      value={form.personCount}
                      onChange={e => {
                        setForm(f => ({ ...f, personCount: e.target.value }));
                        setErrors(er => ({ ...er, personCount: '' }));
                      }}
                    />
                    {errors.personCount && <div className="form-error">{errors.personCount}</div>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Description of Crowd / Incident *</label>
                    <textarea
                      className={`form-textarea${errors.description ? ' error' : ''}`}
                      rows={4}
                      placeholder="Describe congestion cause, blocked walkway, queue buildup, or assistance needed..."
                      value={form.description}
                      onChange={e => {
                        setForm(f => ({ ...f, description: e.target.value }));
                        setErrors(er => ({ ...er, description: '' }));
                      }}
                    />
                    {errors.description && <div className="form-error">{errors.description}</div>}
                  </div>

                  <div className="form-group">
                    <label className="form-label">Upload Photo (Optional — JPG, PNG, WEBP up to 2 MB)</label>
                    {!photoPreview ? (
                      <label className="crp__upload-box">
                        <Upload size={18} />
                        <span>Click to attach a photo</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handlePhotoChange}
                          style={{ display: 'none' }}
                        />
                      </label>
                    ) : (
                      <div className="crp__preview">
                        <img src={photoPreview} alt="Report preview" />
                        <button type="button" className="btn btn-sm btn-danger" onClick={clearPhoto}>
                          <X size={14} /> Remove Photo
                        </button>
                      </div>
                    )}
                    {errors.photo && <div className="form-error">{errors.photo}</div>}
                  </div>

                  <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }} disabled={submitting}>
                    <Send size={16} /> {submitting ? 'Submitting Report…' : 'Submit Report'}
                  </button>
                </form>
              </div>

              {/* Right: Notifications & My Submitted Reports */}
              <div className="crp__side">
                {/* Notifications from Admin */}
                <div className="card crp__card">
                  <div className="crp__card-head">
                    <h3>
                      <Bell size={17} /> Report Updates
                      {notifications.unreadCount > 0 && (
                        <span className="badge badge-red" style={{ marginLeft: 8 }}>{notifications.unreadCount} unread</span>
                      )}
                    </h3>
                    {notifications.unreadCount > 0 && (
                      <button type="button" className="btn btn-sm btn-outline" onClick={handleMarkNotificationsRead}>
                        Mark read
                      </button>
                    )}
                  </div>
                  <div className="crp__notif-list">
                    {notifications.items.length === 0 ? (
                      <div className="crp__empty">No status updates yet.</div>
                    ) : (
                      notifications.items.slice(0, 5).map(n => (
                        <div key={n._id} className={`crp__notif-item${!n.read ? ' crp__notif-item--unread' : ''}`}>
                          <div className="crp__notif-title">{n.title}</div>
                          <div className="crp__notif-msg">{n.message}</div>
                          <div className="crp__notif-time">{new Date(n.createdAt).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Submitted Reports & Admin Responses */}
                <div className="card crp__card">
                  <div className="crp__card-head">
                    <h3>My Submitted Reports ({myReports.length})</h3>
                    <button type="button" className="btn btn-sm btn-outline" onClick={loadData}>
                      <RefreshCw size={13} />
                    </button>
                  </div>

                  <div className="crp__reports-list">
                    {myReports.length === 0 ? (
                      <div className="crp__empty">You have not submitted any crowd reports yet.</div>
                    ) : (
                      myReports.map(r => {
                        const st = STATUS_META[r.status] || STATUS_META.pending;
                        const isExpanded = expandedId === r._id;
                        return (
                          <div key={r._id} className="crp__report-item">
                            <div className="crp__report-top">
                              <div>
                                <span className="crp__report-id">{r.reportId || r._id.slice(-6).toUpperCase()}</span>
                                <strong className="crp__report-loc">{r.locationName || r.location} (F{r.floor})</strong>
                              </div>
                              <span className={`badge ${st.cls}`} style={{ gap: 4 }}>
                                {st.icon} {st.label}
                              </span>
                            </div>

                            <div className="crp__report-meta">
                              <span className={`badge ${LEVEL_BADGE[r.crowdLevel] || 'badge-blue'}`}>
                                {r.crowdLevel.toUpperCase()}
                              </span>
                              <span>👥 {r.personCount} people</span>
                              <span>🕒 {new Date(r.createdAt || r.reportedAt).toLocaleString()}</span>
                            </div>

                            {r.description && <p className="crp__report-desc">{r.description}</p>}

                            {r.photoUrl && (
                              <a href={r.photoUrl} target="_blank" rel="noreferrer" className="crp__report-photo-link">
                                <img src={r.photoUrl} alt="Crowd attachment" className="crp__report-thumb" />
                              </a>
                            )}

                            {r.adminResponse && (
                              <div className="crp__admin-reply">
                                <strong>Admin Response ({r.respondedBy || 'Admin'}):</strong>
                                <p>{r.adminResponse}</p>
                              </div>
                            )}

                            {r.statusHistory?.length > 0 && (
                              <div className="crp__history-wrap">
                                <button
                                  type="button"
                                  className="crp__history-toggle"
                                  onClick={() => setExpandedId(isExpanded ? null : r._id)}
                                >
                                  {isExpanded ? 'Hide Status History ▲' : `View Status History (${r.statusHistory.length}) ▼`}
                                </button>
                                {isExpanded && (
                                  <div className="crp__history-list">
                                    {r.statusHistory.map((h, i) => (
                                      <div key={i} className="crp__history-step">
                                        <span className="badge badge-gray">{h.status.replace('_', ' ')}</span>
                                        <span>{h.response}</span>
                                        <small>{new Date(h.updatedAt).toLocaleString()}</small>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
