import React, { useState, useEffect } from 'react';
import { ArrowUpDown, RefreshCw, Plus, Trash2, AlertTriangle, CheckCircle, XCircle, Wrench } from 'lucide-react';
import { getElevators, updateElevator, createElevator, deleteElevator } from '../../api/elevators';
import { getLocations } from '../../api/locations';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';
import './advanced.css';

const STATUS_META = {
  working:         { icon: '✅', badge: 'working',         label: 'Working' },
  out_of_service:  { icon: '🚫', badge: 'out_of_service',  label: 'Out of Service' },
  maintenance:     { icon: '🔧', badge: 'maintenance',     label: 'Maintenance' },
};

export default function AdminElevatorMonitor() {
  const [elevators, setElevators] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [addOpen, setAddOpen]     = useState(false);
  const [form, setForm]           = useState({ name: '', locationCode: '', floors: [1,2,3], notes: '' });
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [elRes, locRes] = await Promise.all([getElevators(), getLocations()]);
      setElevators(elRes.data);
      setLocations(locRes.data.filter(l => l.type === 'elevator'));
    } catch { showToast('Failed to load elevator data', 'error'); }
    finally { setLoading(false); }
  };

  const setStatus = async (id, status) => {
    try {
      await updateElevator(id, { status });
      showToast(status === 'working' ? '✅ Elevator restored — pathways unblocked' : '🚫 Elevator marked unavailable — A* routes updated', 'success');
      load();
    } catch { showToast('Failed to update elevator status', 'error'); }
  };

  const handleAdd = async () => {
    if (!form.name || !form.locationCode) { showToast('Name and location are required', 'warning'); return; }
    try {
      await createElevator(form);
      showToast('Elevator device added', 'success');
      setAddOpen(false);
      setForm({ name: '', locationCode: '', floors: [1,2,3], notes: '' });
      load();
    } catch { showToast('Failed to add elevator', 'error'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this elevator device?')) return;
    await deleteElevator(id);
    showToast('Elevator device deleted', 'info');
    load();
  };

  const working = elevators.filter(e => e.status === 'working').length;
  const out     = elevators.filter(e => e.status === 'out_of_service').length;
  const maint   = elevators.filter(e => e.status === 'maintenance').length;

  return (
    <div className="adv-page page-wrapper">
      <div className="adv-header">
        <div className="adv-header__title"><ArrowUpDown size={22} /> Smart Elevator Monitoring</div>
        <div className="adv-header__sub">IoT-based elevator status monitoring — automatically synced with A* route calculation</div>
      </div>

      <div className="adv-body">
        {/* Demo notice */}
        <div className="adv-notice adv-notice--demo">
          <span className="adv-notice__icon">📡</span>
          <span><strong>IoT Integration Notice:</strong> Elevator status is managed manually or via a real IoT sensor integration. Changes automatically block/unblock elevator pathways, so A* navigation reroutes in real time. Status marked with <em>Demo</em> uses simulated sensor data.</span>
        </div>

        {/* A* impact alert */}
        {out + maint > 0 && (
          <div className="adv-alert-strip adv-alert-strip--high" style={{ marginBottom: 20 }}>
            <AlertTriangle size={18} />
            <div><strong>{out + maint} elevator(s) unavailable.</strong> A* navigation will automatically route around them via stairs or the alternate elevator.</div>
          </div>
        )}

        {/* Stats */}
        <div className="adv-stats">
          {[
            { val: working, label: '✅ Working',        color: '#2e7d32' },
            { val: out,     label: '🚫 Out of Service', color: '#c62828' },
            { val: maint,   label: '🔧 Maintenance',    color: '#e65100' },
            { val: elevators.length, label: 'Total Devices', color: '#1565c0' },
          ].map((s, i) => (
            <div key={i} className="adv-stat" style={{ '--sc': s.color }}>
              <div className="adv-stat__icon"><ArrowUpDown size={18} /></div>
              <div><span className="adv-stat__val">{s.val}</span><span className="adv-stat__label">{s.label}</span></div>
            </div>
          ))}
        </div>

        {loading ? <div className="loading-container"><div className="spinner" /></div> : (
          <div className="adv-card">
            <div className="adv-card__head">
              <span className="adv-card__title">🛗 Elevator Devices</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={13} /> Refresh</button>
                <button className="btn btn-sm btn-primary" onClick={() => setAddOpen(true)}><Plus size={14} /> Add Elevator</button>
              </div>
            </div>
            <div className="adv-card__body">
              {elevators.length === 0 ? (
                <div className="adv-empty"><div className="adv-empty__icon">🛗</div><div className="adv-empty__title">No elevator devices registered</div></div>
              ) : (
                <div className="adv-device-grid">
                  {elevators.map(el => {
                    const meta = STATUS_META[el.status] || STATUS_META.working;
                    return (
                      <div key={el._id} className="adv-device-card" style={el.status !== 'working' ? { border: '1px solid rgba(200,40,40,0.3)' } : {}}>
                        <div className="adv-device-card__header">
                          <div>
                            <div className="adv-device-card__name">{meta.icon} {el.name}</div>
                            <div className="adv-device-card__loc">{el.locationCode}</div>
                          </div>
                          <span className={`adv-badge adv-badge--${meta.badge}`}>{meta.label}</span>
                        </div>
                        <div className="adv-device-card__body">
                          <div className="adv-device-card__meta">
                            <div>🏢 Floors served: {el.floors?.length ? el.floors.join(', ') : '—'}</div>
                            <div>🕐 Last sensor: {new Date(el.lastSensorUpdate).toLocaleString()}</div>
                            {el.isDemo && <div><span className="adv-badge adv-badge--demo">📡 Demo Sensor</span></div>}
                            {el.notes && <div>📝 {el.notes}</div>}
                          </div>
                          <div className="adv-device-card__actions">
                            {el.status !== 'working' && (
                              <button className="btn btn-sm btn-success" onClick={() => setStatus(el._id, 'working')}>
                                <CheckCircle size={13} /> Restore
                              </button>
                            )}
                            {el.status !== 'out_of_service' && (
                              <button className="btn btn-sm btn-danger" onClick={() => setStatus(el._id, 'out_of_service')}>
                                <XCircle size={13} /> Out of Service
                              </button>
                            )}
                            {el.status !== 'maintenance' && (
                              <button className="btn btn-sm btn-outline" onClick={() => setStatus(el._id, 'maintenance')}>
                                <Wrench size={13} /> Maintenance
                              </button>
                            )}
                            <button className="btn btn-sm btn-outline" onClick={() => handleDelete(el._id)}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Wheelchair note */}
        <div className="adv-notice adv-notice--info" style={{ marginTop: 20 }}>
          <span className="adv-notice__icon">♿</span>
          <span><strong>Wheelchair Impact:</strong> When an elevator is Out of Service or under Maintenance, its pathways are blocked in the routing graph. Wheelchair navigation (which excludes stairs) will automatically route to the alternate elevator where available.</span>
        </div>
      </div>

      {/* Add Elevator Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="🛗 Add Elevator Device">
        <div>
          <div className="form-group"><label className="form-label">Elevator Name *</label>
            <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Elevator C" /></div>
          <div className="form-group"><label className="form-label">Location (elevator node) *</label>
            <select className="form-select" value={form.locationCode} onChange={e => setForm(f => ({ ...f, locationCode: e.target.value }))}>
              <option value="">— Select elevator location —</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} (Floor {l.floor})</option>)}
            </select></div>
          <div className="form-group"><label className="form-label">Floors Served</label>
            <div style={{ display: 'flex', gap: 10 }}>
              {[1,2,3].map(f => (
                <label key={f} style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 600 }}>
                  <input type="checkbox" checked={form.floors.includes(f)}
                    onChange={e => setForm(fm => ({
                      ...fm,
                      floors: e.target.checked ? [...fm.floors, f].sort() : fm.floors.filter(x => x !== f)
                    }))} />
                  Floor {f}
                </label>
              ))}
            </div></div>
          <div className="form-group"><label className="form-label">Notes</label>
            <input className="form-input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="e.g. freight elevator" /></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleAdd}>Add Device</button>
            <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setAddOpen(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
