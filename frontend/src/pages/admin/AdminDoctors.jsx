import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, RefreshCw } from 'lucide-react';
import { getDoctors, createDoctor, updateDoctor, deleteDoctor } from '../../api/doctors';
import { getDepartments } from '../../api/departments';
import Modal from '../../components/Modal';
import { useToastContext } from '../../context/ToastContext';

export default function AdminDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingDoc, setEditingDoc] = useState(null);
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, depRes] = await Promise.all([getDoctors(), getDepartments()]);
      setDoctors(dRes.data);
      setDepartments(depRes.data);
    } catch { showToast('Failed to load data', 'error'); }
    finally { setLoading(false); }
  };

  const saveDoc = async (doc) => {
    try {
      if (doc._id) await updateDoctor(doc._id, doc);
      else await createDoctor(doc);
      setEditingDoc(null);
      setDoctors((await getDoctors()).data);
      showToast('Doctor saved', 'success');
    } catch (e) { showToast(e.response?.data?.message || 'Failed to save', 'error'); }
  };

  const deleteDoc = async (id) => {
    if (!window.confirm('Delete this doctor?')) return;
    try {
      await deleteDoctor(id);
      setDoctors(ds => ds.filter(d => d._id !== id));
      showToast('Doctor deleted', 'info');
    } catch { showToast('Failed to delete', 'error'); }
  };

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{background: 'linear-gradient(135deg, #263238, #37474f)'}}>
        <div className="container">
          <div className="page-header-title">👨‍⚕️ Doctor & Department Management</div>
          <div className="page-header-subtitle">Manage doctors and departments</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container-wide">
          <div className="admin__toolbar">
            <h3>Doctors ({doctors.length})</h3>
            <div style={{display: 'flex', gap: 8}}>
              <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={14} /> Refresh</button>
              <button className="btn btn-sm btn-primary" onClick={() => setEditingDoc({ name: '', specialization: '', department: '', floor: 1, roomNumber: '', available: true, rating: 4.5, experience: 5, bio: '' })}>
                <Plus size={16} /> Add Doctor
              </button>
            </div>
          </div>
          {loading ? <div className="loading-container"><div className="spinner" /></div> : (
            <div className="admin__table-wrap">
              <table className="admin__table">
                <thead><tr><th>Name</th><th>Specialization</th><th>Department</th><th>Floor</th><th>Room</th><th>Rating</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {doctors.map(d => (
                    <tr key={d._id}>
                      <td><strong>{d.name}</strong></td>
                      <td>{d.specialization}</td>
                      <td>{d.department}</td>
                      <td>{d.floor}</td>
                      <td>{d.roomNumber}</td>
                      <td>⭐ {d.rating}</td>
                      <td><span className={`badge ${d.available ? 'badge-green' : 'badge-gray'}`}>{d.available ? 'Available' : 'Unavailable'}</span></td>
                      <td>
                        <button className="admin__icon-btn" onClick={() => setEditingDoc({ ...d })}><Edit size={15} /></button>
                        <button className="admin__icon-btn admin__icon-btn--danger" onClick={() => deleteDoc(d._id)}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Departments section */}
          <div className="admin__toolbar" style={{marginTop: 40}}><h3>Departments ({departments.length})</h3></div>
          <div className="admin__cards-grid">
            {departments.map(d => (
              <div key={d._id} className="admin__dept-card">
                <div className="admin__dept-header">
                  <h4>{d.name}</h4>
                  <span className="badge badge-blue">Floor {d.floor}</span>
                </div>
                <p>{d.description}</p>
                <p><strong>Head:</strong> {d.headDoctor || '—'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal isOpen={!!editingDoc} onClose={() => setEditingDoc(null)} title={editingDoc?._id ? 'Edit Doctor' : 'Add Doctor'}>
        {editingDoc && (
          <div>
            {[{ f: 'name', label: 'Name' }, { f: 'specialization', label: 'Specialization' }, { f: 'department', label: 'Department' }, { f: 'floor', label: 'Floor' }, { f: 'roomNumber', label: 'Room Number' }, { f: 'experience', label: 'Experience (years)' }, { f: 'rating', label: 'Rating' }, { f: 'bio', label: 'Bio' }].map(({ f, label }) => (
              <div className="form-group" key={f}>
                <label className="form-label">{label}</label>
                <input className="form-input" value={editingDoc[f] ?? ''}
                  onChange={e => setEditingDoc(d => ({ ...d, [f]: f === 'floor' || f === 'experience' || f === 'rating' ? Number(e.target.value) : e.target.value }))} />
              </div>
            ))}
            <div className="form-group">
              <label className="form-label">
                <input type="checkbox" checked={editingDoc.available ?? true}
                  onChange={e => setEditingDoc(d => ({ ...d, available: e.target.checked }))} />{' '}Available
              </label>
            </div>
            <button className="btn btn-primary" style={{width: '100%', justifyContent: 'center'}} onClick={() => saveDoc(editingDoc)}>Save</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
