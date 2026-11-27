import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, RefreshCw } from 'lucide-react';
import { getFacilities, createFacility, updateFacility, deleteFacility } from '../../api/facilities';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';

export default function AdminFacilities() {
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingFac, setEditingFac] = useState(null);
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try { setFacilities((await getFacilities()).data); }
    catch { showToast('Failed to load facilities', 'error'); }
    finally { setLoading(false); }
  };

  const saveFac = async (fac) => {
    try {
      if (fac._id) await updateFacility(fac._id, fac);
      else await createFacility(fac);
      setEditingFac(null);
      await load();
      showToast('Facility saved', 'success');
    } catch (e) { showToast(e.response?.data?.message || 'Failed to save', 'error'); }
  };

  const deleteFac = async (id) => {
    if (!window.confirm('Delete this facility?')) return;
    try {
      await deleteFacility(id);
      setFacilities(fs => fs.filter(f => f._id !== id));
      showToast('Facility deleted', 'info');
    } catch { showToast('Failed to delete', 'error'); }
  };

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{background: 'linear-gradient(135deg, #263238, #37474f)'}}>
        <div className="container">
          <div className="page-header-title">🏥 Facilities Management</div>
          <div className="page-header-subtitle">Manage hospital facilities: pharmacy, lab, ICU, washrooms, etc.</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container-wide">
          <div className="admin__toolbar">
            <h3>Facilities ({facilities.length})</h3>
            <div style={{display: 'flex', gap: 8}}>
              <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={14} /> Refresh</button>
              <button className="btn btn-sm btn-primary" onClick={() => setEditingFac({ name: '', type: '', floor: 1, locationCode: '', operatingHours: '', contact: '' })}>
                <Plus size={16} /> Add Facility
              </button>
            </div>
          </div>
          {loading ? <div className="loading-container"><div className="spinner" /></div> : (
            <div className="admin__table-wrap">
              <table className="admin__table">
                <thead><tr><th>Name</th><th>Type</th><th>Floor</th><th>Location Code</th><th>Hours</th><th>Contact</th><th>Actions</th></tr></thead>
                <tbody>
                  {facilities.map(f => (
                    <tr key={f._id}>
                      <td><strong>{f.name}</strong></td>
                      <td><span className="badge badge-blue" style={{fontSize: '0.72rem'}}>{f.type}</span></td>
                      <td>{f.floor}</td>
                      <td><code style={{fontSize: '0.78rem'}}>{f.locationCode}</code></td>
                      <td style={{fontSize: '0.8rem'}}>{f.operatingHours}</td>
                      <td style={{fontSize: '0.8rem'}}>{f.contact}</td>
                      <td>
                        <button className="admin__icon-btn" onClick={() => setEditingFac({ ...f })}><Edit size={15} /></button>
                        <button className="admin__icon-btn admin__icon-btn--danger" onClick={() => deleteFac(f._id)}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <Modal isOpen={!!editingFac} onClose={() => setEditingFac(null)} title={editingFac?._id ? 'Edit Facility' : 'Add Facility'}>
        {editingFac && (
          <div>
            {[{ f: 'name', label: 'Name' }, { f: 'type', label: 'Type (pharmacy/lab/icu/washroom/cafeteria/atm/elevator/bloodbank)' }, { f: 'floor', label: 'Floor' }, { f: 'locationCode', label: 'Location Code' }, { f: 'operatingHours', label: 'Operating Hours' }, { f: 'contact', label: 'Contact' }].map(({ f, label }) => (
              <div className="form-group" key={f}>
                <label className="form-label">{label}</label>
                <input className="form-input" value={editingFac[f] ?? ''}
                  onChange={e => setEditingFac(fc => ({ ...fc, [f]: f === 'floor' ? Number(e.target.value) : e.target.value }))} />
              </div>
            ))}
            <button className="btn btn-primary" style={{width: '100%', justifyContent: 'center'}} onClick={() => saveFac(editingFac)}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
