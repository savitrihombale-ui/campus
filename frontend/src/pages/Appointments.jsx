import React, { useState, useEffect } from 'react';
import { Calendar, Clock, User, Trash2, Navigation2 } from 'lucide-react';
import { getAppointments, cancelAppointment } from '../api/appointments';
import { useNavigate } from 'react-router-dom';
import { useNavigation } from '../context/NavigationContext';
import './Appointments.css';

export default function Appointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();
  const { setSelectedTo, setCurrentFloor } = useNavigation();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getAppointments();
      setAppointments(res.data);
    } catch { } finally { setLoading(false); }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await cancelAppointment(id);
      setAppointments(a => a.map(ap => ap._id === id ? { ...ap, status: 'cancelled' } : ap));
    } catch { alert('Failed to cancel appointment.'); }
  };

  const handleNavigate = (appt) => {
    if (appt.doctor?.locationId) {
      setSelectedTo(appt.doctor.locationId);
      setCurrentFloor(appt.doctor.floor);
      navigate('/map');
    }
  };

  const filtered = filter === 'all' ? appointments : appointments.filter(a => a.status === filter);

  const statusColor = { pending: 'badge-orange', confirmed: 'badge-green', cancelled: 'badge-gray', completed: 'badge-blue' };

  return (
    <div className="appts-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">📅 My Appointments</div>
          <div className="page-header-subtitle">View and manage your doctor appointments</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="appts-filters">
            {['all', 'pending', 'confirmed', 'cancelled', 'completed'].map(s => (
              <button key={s} className={`appts-filter-btn${filter === s ? ' active' : ''}`} onClick={() => setFilter(s)}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>

          {loading && <div className="loading-container"><div className="spinner" /></div>}

          {!loading && filtered.length === 0 && (
            <div className="alert alert-info">No appointments found. <a href="/doctors">Find a doctor</a> to book one.</div>
          )}

          <div className="appts-list">
            {filtered.map(appt => (
              <div key={appt._id} className={`appt-card${appt.status === 'cancelled' ? ' appt-card--cancelled' : ''}`}>
                <div className="appt-card__header">
                  <div>
                    <h4>{appt.doctor?.name || 'Doctor'}</h4>
                    <p>{appt.doctor?.specialization} — {appt.doctor?.department}</p>
                  </div>
                  <span className={`badge ${statusColor[appt.status] || 'badge-gray'}`}>{appt.status}</span>
                </div>
                <div className="appt-card__details">
                  <div><Calendar size={15} /> {appt.date}</div>
                  <div><Clock size={15} /> {appt.time}</div>
                  <div><User size={15} /> Room {appt.doctor?.roomNumber}, Floor {appt.doctor?.floor}</div>
                </div>
                <p className="appt-card__reason">Reason: {appt.reason}</p>
                {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                  <div className="appt-card__actions">
                    <button className="btn btn-sm btn-outline" onClick={() => handleNavigate(appt)}>
                      <Navigation2 size={14} /> Navigate to Room
                    </button>
                    <button className="btn btn-sm btn-danger" onClick={() => handleCancel(appt._id)}>
                      <Trash2 size={14} /> Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
