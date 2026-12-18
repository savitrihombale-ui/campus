import React, { useState, useEffect } from 'react';
import { Camera, Plus, Trash2, Edit, RefreshCw, AlertTriangle, Wifi, WifiOff } from 'lucide-react';
import { getCameras, createCamera, updateCamera, deleteCamera, reportCameraCount } from '../../api/cameras';
import { getLocations } from '../../api/locations';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const STATUS_ICON   = { online: '🟢', offline: '🔴', error: '⚠️', unconfigured: '⚙️' };
const LEVEL_ICON    = { low: '🟢', moderate: '🟡', high: '🔴', unknown: '⚫' };

export default function AdminCameraDetection() {
  const [cameras, setCameras]       = useState([]);
  const [locations, setLocations]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [addOpen, setAddOpen]       = useState(false);
  const [countModal, setCountModal] = useState(null); // { cam }
  const [editModal, setEditModal]   = useState(null); // cam obj
  const [countVal, setCountVal]     = useState('');
  const [form, setForm] = useState({ name: '', locationCode: '', floor: 1, threshold: 10, streamUrl: '', notes: '' });
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [camRes, locRes] = await Promise.all([getCameras(), getLocations()]);
      setCameras(camRes.data);
      setLocations(locRes.data.filter(l => l.type !== 'corridor'));
    } catch { showToast('Failed to load camera data', 'error'); }
    finally { setLoading(false); }
  };

  const handleAdd = async () => {
    if (!form.name || !form.locationCode) { showToast('Name and location are required', 'warning'); return; }
    try {
      const loc = locations.find(l => l.code === form.locationCode);
      await createCamera({ ...form, floor: loc?.floor || 1 });
      showToast('Camera device added', 'success');
      setAddOpen(false);
      setForm({ name: '', locationCode: '', floor: 1, threshold: 10, streamUrl: '', notes: '' });
      load();
    } catch { showToast('Failed to add camera', 'error'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this camera configuration?')) return;
    await deleteCamera(id);
    showToast('Camera deleted', 'info');
    load();
  };

  const handleCountReport = async () => {
    if (countVal === '' || isNaN(Number(countVal))) { showToast('Enter a valid person count', 'warning'); return; }
    try {
      const res = await reportCameraCount(countModal._id, { personCount: Number(countVal) });
      showToast(res.data.alert ? '🔴 HIGH CROWD alert triggered!' : 'Count updated', res.data.alert ? 'warning' : 'success');
      setCountModal(null); setCountVal('');
      load();
    } catch { showToast('Failed to update count', 'error'); }
  };

  const handleEditStatus = async (id, status) => {
    try {
      await updateCamera(id, { status });
      showToast(`Camera status set to ${status}`, 'success');
      load();
    } catch { showToast('Failed to update status', 'error'); }
  };

  const highAlerts = cameras.filter(c => c.crowdLevel === 'high');

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__title"><Camera size={22} /> Camera-Based Crowd Detection</div>
        <div className="adv-header__sub">Monitor authorized camera feeds and crowd levels across the hospital</div>
      </div>

      <div className="adv-body">
        {/* Privacy notice */}
        <div className="adv-notice adv-notice--info">
          <span className="adv-notice__icon">🔒</span>
          <span><strong>Privacy Notice:</strong> This system counts people only. No facial recognition, identity capture, or biometric data collection is performed. All cameras must be authorized by hospital management. Stream URLs are never exposed publicly.</span>
        </div>

        {/* Setup banner if no cameras */}
        {!loading && cameras.length === 0 && (
          <div className="adv-notice adv-notice--setup">
            <span className="adv-notice__icon"><Camera size={16} /></span>
            <span><strong>No cameras configured.</strong> Add a camera device below to begin monitoring. Each camera entry represents an authorized monitoring point in the hospital.</span>
          </div>
        )}

        {/* High crowd alerts */}
        {highAlerts.length > 0 && (
          <div className="adv-card" style={{ marginBottom: 20 }}>
            <div className="adv-card__head"><span className="adv-card__title" style={{ color: '#c62828' }}>🔴 HIGH CROWD ALERTS</span></div>
            <div className="adv-card__body">
              {highAlerts.map(c => (
                <div key={c._id} className="adv-alert-strip adv-alert-strip--high">
                  <AlertTriangle size={16} />
                  <div>
                    <strong>{c.name}</strong> at {c.locationCode} (Floor {c.floor}) — <strong>{c.lastDetectedCount} people detected</strong>
                    <div style={{ fontSize: '0.78rem', fontWeight: 400 }}>Threshold: {c.threshold} · Last updated: {new Date(c.lastUpdated).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="adv-stats">
          {[
            { val: cameras.length, label: 'Total Cameras', color: '#1565c0' },
            { val: cameras.filter(c => c.status === 'online').length,  label: 'Online',       color: '#2e7d32' },
            { val: cameras.filter(c => c.status === 'offline').length, label: 'Offline',      color: '#c62828' },
            { val: cameras.filter(c => c.crowdLevel === 'high').length,label: 'High Crowd',   color: '#e65100' },
          ].map((s, i) => (
            <div key={i} className="adv-stat" style={{ '--sc': s.color }}>
              <div className="adv-stat__icon"><Camera size={18} /></div>
              <div><span className="adv-stat__val">{s.val}</span><span className="adv-stat__label">{s.label}</span></div>
            </div>
          ))}
        </div>

        {/* Camera cards */}
        <div className="adv-card">
          <div className="adv-card__head">
            <span className="adv-card__title">📷 Camera Devices</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /> Refresh</button>
              <button className="btn btn-sm btn-primary" onClick={() => setAddOpen(true)}><Plus size={14} /> Add Camera</button>
            </div>
          </div>
          <div className="adv-card__body">
            {loading ? <div className="loading-container"><div className="spinner" /></div> : cameras.length === 0 ? (
              <div className="adv-empty">
                <div className="adv-empty__icon"><Camera size={40} /></div>
                <div className="adv-empty__title">No cameras configured</div>
                <div className="adv-empty__sub">Add your first camera device to start monitoring</div>
              </div>
            ) : (
              <div className="adv-device-grid">
                {cameras.map(cam => (
                  <div key={cam._id} className="adv-device-card">
                    <div className="adv-device-card__header">
                      <div>
                        <div className="adv-device-card__name">{cam.name}</div>
                        <div className="adv-device-card__loc">{cam.locationCode} · Floor {cam.floor}</div>
                      </div>
                      <span className={`adv-badge adv-badge--${cam.status}`}>
                        {STATUS_ICON[cam.status]} {cam.status}
                      </span>
                    </div>
                    <div className="adv-device-card__body">
                      <div className="adv-device-card__meta">
                        <div>👥 Detected: <strong>{cam.lastDetectedCount} people</strong></div>
                        <div>Crowd: <span className={`adv-badge adv-badge--${cam.crowdLevel}`}>{LEVEL_ICON[cam.crowdLevel]} {cam.crowdLevel}</span></div>
                        <div>🎯 Threshold: {cam.threshold} · 🕐 {new Date(cam.lastUpdated).toLocaleString()}</div>
                        <div>🎥 Stream: {cam.streamUrl === '(configured)' ? '✅ Configured' : <span style={{ color: '#90a4ae' }}>Not configured</span>}</div>
                        {cam.notes && <div>📝 {cam.notes}</div>}
                      </div>
                      <div className="adv-device-card__actions">
                        <button className="btn btn-sm btn-primary" onClick={() => { setCountModal(cam); setCountVal(''); }}>
                          👥 Update Count
                        </button>
                        {cam.status !== 'online' && (
                          <button className="btn btn-sm btn-success" onClick={() => handleEditStatus(cam._id, 'online')}>
                            <Wifi size={13} /> Set Online
                          </button>
                        )}
                        {cam.status !== 'offline' && (
                          <button className="btn btn-sm btn-outline" onClick={() => handleEditStatus(cam._id, 'offline')}>
                            <WifiOff size={13} /> Set Offline
                          </button>
                        )}
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(cam._id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Camera Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="📷 Add Camera Device">
        <div>
          <div className="form-group"><label className="form-label">Camera Name *</label>
            <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Main Entrance Camera" /></div>
          <div className="form-group"><label className="form-label">Location *</label>
            <select className="form-select" value={form.locationCode} onChange={e => setForm(f => ({ ...f, locationCode: e.target.value }))}>
              <option value="">— Select location —</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} (Floor {l.floor})</option>)}
            </select></div>
          <div className="form-group"><label className="form-label">Crowd Alert Threshold</label>
            <input className="form-input" type="number" min="1" value={form.threshold}
              onChange={e => setForm(f => ({ ...f, threshold: Number(e.target.value) }))} placeholder="Alert when people count exceeds..." /></div>
          <div className="form-group"><label className="form-label">Stream URL (optional)</label>
            <input className="form-input" value={form.streamUrl} onChange={e => setForm(f => ({ ...f, streamUrl: e.target.value }))} placeholder="rtsp:// or http:// — requires server-side integration" /></div>
          <div className="form-group"><label className="form-label">Notes</label>
            <textarea className="form-textarea" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleAdd}>Add Camera</button>
            <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setAddOpen(false)}>Cancel</button>
          </div>
        </div>
      </Modal>

      {/* Update Count Modal */}
      <Modal isOpen={!!countModal} onClose={() => setCountModal(null)} title={`👥 Update Count — ${countModal?.name}`}>
        <div>
          <div className="alert alert-info" style={{ marginBottom: 16 }}>Enter the current estimated number of people visible in this camera's view. Crowd level is auto-computed from the configured threshold ({countModal?.threshold}).</div>
          <div className="form-group"><label className="form-label">Person Count *</label>
            <input className="form-input" type="number" min="0" value={countVal} onChange={e => setCountVal(e.target.value)} placeholder="0" autoFocus /></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleCountReport}>Update</button>
            <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setCountModal(null)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
