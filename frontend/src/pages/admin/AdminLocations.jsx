import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { getLocations, createLocation, updateLocation, deleteLocation } from '../../api/locations';
import { getFloors, createFloor, updateFloor, deleteFloor } from '../../api/floors';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';

export default function AdminLocations() {
  const [locations, setLocations] = useState([]);
  const [floors, setFloors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingLoc, setEditingLoc] = useState(null);
  const [editingFloor, setEditingFloor] = useState(null);
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [lRes, fRes] = await Promise.all([getLocations(), getFloors()]);
      setLocations(lRes.data);
      setFloors(fRes.data);
    } catch { showToast('Failed to load data', 'error'); }
    finally { setLoading(false); }
  };

  const saveLoc = async (loc) => {
    try {
      if (loc._id) await updateLocation(loc._id, loc);
      else await createLocation(loc);
      setEditingLoc(null);
      await load();
      showToast('Location saved', 'success');
    } catch (e) { showToast(e.response?.data?.message || 'Failed to save location', 'error'); }
  };

  const deleteLoc = async (id) => {
    if (!window.confirm('Delete this location? This cannot be undone.')) return;
    try {
      await deleteLocation(id);
      setLocations(ls => ls.filter(l => l._id !== id));
      showToast('Location deleted', 'info');
    } catch { showToast('Failed to delete', 'error'); }
  };

  const saveFloor = async (f) => {
    try {
      if (f._id) await updateFloor(f._id, f);
      else await createFloor(f);
      setEditingFloor(null);
      await load();
      showToast('Floor saved', 'success');
    } catch { showToast('Failed to save floor', 'error'); }
  };

  const deleteFloorFn = async (id) => {
    if (!window.confirm('Delete this floor?')) return;
    try {
      await deleteFloor(id);
      setFloors(fs => fs.filter(f => f._id !== id));
      showToast('Floor deleted', 'info');
    } catch { showToast('Failed to delete floor', 'error'); }
  };

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{background: 'linear-gradient(135deg, #263238, #37474f)'}}>
        <div className="container">
          <div className="page-header-title">📍 Location & Floor Management</div>
          <div className="page-header-subtitle">Manage hospital locations, rooms, and floors</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container-wide">
          {loading ? <div className="loading-container"><div className="spinner" /></div> : (
            <>
              {/* Locations table */}
              <div className="admin__toolbar">
                <h3>Locations ({locations.length})</h3>
                <div style={{display: 'flex', gap: 8}}>
                  <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={14} /> Refresh</button>
                  <button className="btn btn-sm btn-primary" onClick={() => setEditingLoc({ name: '', code: '', type: 'room', floor: 1, x: 0, y: 0, accessible: true })}>
                    <Plus size={16} /> Add Location
                  </button>
                </div>
              </div>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Floor</th><th>Coords</th><th>Accessible</th><th>Actions</th></tr></thead>
                  <tbody>
                    {locations.map(l => (
                      <tr key={l._id}>
                        <td><code style={{fontSize: '0.8rem', background: '#f0f4f8', padding: '2px 6px', borderRadius: 4}}>{l.code}</code></td>
                        <td><strong>{l.name}</strong></td>
                        <td><span className="badge badge-blue" style={{fontSize: '0.72rem'}}>{l.type}</span></td>
                        <td>{l.floor}</td>
                        <td style={{fontSize: '0.78rem', color: '#90a4ae'}}>{l.x},{l.y}</td>
                        <td>{l.accessible ? <CheckCircle size={16} color="#2e7d32" /> : <XCircle size={16} color="#d32f2f" />}</td>
                        <td>
                          <button className="admin__icon-btn" onClick={() => setEditingLoc({ ...l })}><Edit size={15} /></button>
                          <button className="admin__icon-btn admin__icon-btn--danger" onClick={() => deleteLoc(l._id)}><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Floors section */}
              <div className="admin__toolbar" style={{marginTop: 40}}>
                <h3>Floors ({floors.length})</h3>
                <button className="btn btn-sm btn-primary" onClick={() => setEditingFloor({ floorNumber: '', name: '', description: '', departments: [] })}>
                  <Plus size={16} /> Add Floor
                </button>
              </div>
              <div className="admin__cards-grid">
                {floors.map(f => (
                  <div key={f._id} className="admin__floor-card">
                    <div className="admin__floor-num">F{f.floorNumber}</div>
                    <div>
                      <h4>{f.name}</h4>
                      <p>{f.description}</p>
                    </div>
                    <div style={{display: 'flex', gap: 6, marginTop: 8}}>
                      <button className="admin__icon-btn" onClick={() => setEditingFloor({ ...f })}><Edit size={15} /></button>
                      <button className="admin__icon-btn admin__icon-btn--danger" onClick={() => deleteFloorFn(f._id)}><Trash2 size={15} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Location modal */}
      <Modal isOpen={!!editingLoc} onClose={() => setEditingLoc(null)} title={editingLoc?._id ? 'Edit Location' : 'Add Location'}>
        {editingLoc && (
          <div>
            {['name', 'code', 'type', 'floor', 'x', 'y'].map(field => (
              <div className="form-group" key={field}>
                <label className="form-label">{field.charAt(0).toUpperCase() + field.slice(1)}</label>
                <input className="form-input" value={editingLoc[field] ?? ''}
                  onChange={e => setEditingLoc(l => ({ ...l, [field]: field === 'floor' || field === 'x' || field === 'y' ? Number(e.target.value) : e.target.value }))} />
              </div>
            ))}
            <div className="form-group">
              <label className="form-label">
                <input type="checkbox" checked={editingLoc.accessible ?? true}
                  onChange={e => setEditingLoc(l => ({ ...l, accessible: e.target.checked }))} />{' '}Accessible
              </label>
            </div>
            <button className="btn btn-primary" style={{width: '100%', justifyContent: 'center'}} onClick={() => saveLoc(editingLoc)}>Save</button>
          </div>
        )}
      </Modal>

      {/* Floor modal */}
      <Modal isOpen={!!editingFloor} onClose={() => setEditingFloor(null)} title={editingFloor?._id ? 'Edit Floor' : 'Add Floor'}>
        {editingFloor && (
          <div>
            {['floorNumber', 'name', 'description'].map(field => (
              <div className="form-group" key={field}>
                <label className="form-label">{field}</label>
                <input className="form-input" value={editingFloor[field] ?? ''}
                  onChange={e => setEditingFloor(f => ({ ...f, [field]: field === 'floorNumber' ? Number(e.target.value) : e.target.value }))} />
              </div>
            ))}
            <button className="btn btn-primary" style={{width: '100%', justifyContent: 'center'}} onClick={() => saveFloor(editingFloor)}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
