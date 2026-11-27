import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DoctorCard from '../components/DoctorCard';
import SearchBar from '../components/SearchBar';
import Modal from '../components/Modal';
import { getDoctors } from '../api/doctors';
import { createAppointment, getAppointments, cancelAppointment } from '../api/appointments';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { useToastContext } from '../context/ToastContext';
import { Calendar, Trash2 } from 'lucide-react';
import './FindDoctor.css';

const DEPARTMENTS = ['All', 'Emergency', 'Cardiology', 'Neurology', 'Surgery', 'Orthopedics', 'General Medicine'];

export default function FindDoctor() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [bookDoctor, setBookDoctor] = useState(null);
  const [form, setForm] = useState({ date: '', time: '', reason: '' });
  const [formErrors, setFormErrors] = useState({});
  const [booking, setBooking] = useState(false);
  const [bookSuccess, setBookSuccess] = useState('');
  const [bookError, setBookError] = useState('');

  const [appointments, setAppointments] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(false);

  const { isLoggedIn } = useAuth();
  const { setSelectedTo, setCurrentFloor } = useNavigation();
  const { showToast } = useToastContext();
  const navigate = useNavigate();

  useEffect(() => {
    loadDoctors();
    if (isLoggedIn) loadAppointments();
  }, [isLoggedIn]);

  const loadDoctors = async () => {
    try {
      const res = await getDoctors();
      setDoctors(res.data);
    } catch { } finally { setLoading(false); }
  };

  const loadAppointments = async () => {
    setLoadingAppts(true);
    try {
      const res = await getAppointments();
      setAppointments(res.data);
    } catch {} finally { setLoadingAppts(false); }
  };

  const handleCancelAppt = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await cancelAppointment(id);
      setAppointments(a => a.map(ap => ap._id === id ? { ...ap, status: 'cancelled' } : ap));
    } catch { alert('Failed to cancel.'); }
  };

  const filtered = doctors.filter(d => {
    const matchSearch = !search || d.name.toLowerCase().includes(search.toLowerCase()) || d.specialization.toLowerCase().includes(search.toLowerCase());
    const matchDept = deptFilter === 'All' || d.department === deptFilter;
    return matchSearch && matchDept;
  });

  const handleNavigate = (doctor) => {
    if (doctor.locationId) {
      setSelectedTo(doctor.locationId.code);
      setCurrentFloor(doctor.floor);
      navigate('/map');
    } else {
      alert(`Dr. ${doctor.name} is in Room ${doctor.roomNumber} on Floor ${doctor.floor}`);
    }
  };

  const validateBooking = () => {
    const e = {};
    if (!form.date) e.date = 'Date is required';
    else {
      const d = new Date(form.date);
      if (d < new Date()) e.date = 'Please select a future date';
    }
    if (!form.time) e.time = 'Time is required';
    if (!form.reason.trim()) e.reason = 'Reason is required';
    setFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleBook = async () => {
    if (!isLoggedIn) { navigate('/login'); return; }
    if (!validateBooking()) return;
    setBooking(true);
    setBookError('');
    try {
      await createAppointment({ doctor: bookDoctor._id, ...form });
      setBookSuccess(`Appointment booked with ${bookDoctor.name} on ${form.date} at ${form.time}`);
      showToast(`✅ Appointment booked with ${bookDoctor.name}`, 'success');
      setTimeout(() => { setBookDoctor(null); setBookSuccess(''); setForm({ date: '', time: '', reason: '' }); }, 3000);
    } catch (err) {
      setBookError(err.response?.data?.message || 'Failed to book appointment');
    } finally { setBooking(false); }
  };

  return (
    <div className="find-doctor page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">👨‍⚕️ Find a Doctor</div>
          <div className="page-header-subtitle">Search our medical team, view profiles, and book appointments</div>
          {isLoggedIn && appointments.filter(a => a.status === 'pending').length > 0 && (
            <div className="fd-appts-badge">
              📅 {appointments.filter(a => a.status === 'pending').length} upcoming appointment{appointments.filter(a => a.status === 'pending').length !== 1 ? 's' : ''}
            </div>
          )}
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          {/* Search & Filter */}
          <div className="find-doctor__search-row">
            <SearchBar value={search} onChange={setSearch} placeholder="Search by name or specialization..." />
            <div className="find-doctor__dept-filters">
              {DEPARTMENTS.map(d => (
                <button key={d} className={`find-doctor__dept-btn${deptFilter === d ? ' find-doctor__dept-btn--active' : ''}`} onClick={() => setDeptFilter(d)}>
                  {d}
                </button>
              ))}
            </div>
          </div>

          <p className="find-doctor__count">{filtered.length} doctor{filtered.length !== 1 ? 's' : ''} found</p>

          {loading ? (
            <div className="loading-container"><div className="spinner" /><p>Loading doctors...</p></div>
          ) : filtered.length === 0 ? (
            <div className="alert alert-info">No doctors found matching your search.</div>
          ) : (
            <div className="grid-auto">
              {filtered.map(doc => (
                <DoctorCard key={doc._id} doctor={doc} onBook={setBookDoctor} onNavigate={handleNavigate} />
              ))}
            </div>
          )}
        </div>

        {/* My Appointments Section */}
        <div className="container">
          <div className="fd-appts">
            <h3 className="fd-appts__title"><Calendar size={18} /> My Appointments</h3>
            {!isLoggedIn ? (
              <div className="alert alert-info">Sign in to view your appointments. <a href="/login">Sign In</a></div>
            ) : loadingAppts ? (
              <div className="loading-container" style={{padding: '20px 0'}}><div className="spinner" /></div>
            ) : appointments.length === 0 ? (
              <div className="alert alert-info">No appointments yet. Book one above.</div>
            ) : (
              <div className="fd-appts__list">
                {appointments.map(appt => (
                  <div key={appt._id} className={`fd-appt-item${appt.status === 'cancelled' ? ' fd-appt-item--cancelled' : ''}`}>
                    <div className="fd-appt-item__info">
                      <strong>{appt.doctor?.name || 'Doctor'}</strong>
                      <span>{appt.doctor?.specialization}</span>
                      <span>📅 {appt.date} at {appt.time}</span>
                      <span>📍 Floor {appt.doctor?.floor}, Room {appt.doctor?.roomNumber}</span>
                    </div>
                    <div className="fd-appt-item__right">
                      <span className={`badge ${{ pending: 'badge-orange', confirmed: 'badge-green', cancelled: 'badge-gray', completed: 'badge-blue' }[appt.status] || 'badge-gray'}`}>
                        {appt.status}
                      </span>
                      {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                        <button className="btn btn-sm btn-danger" onClick={() => handleCancelAppt(appt._id)}>
                          <Trash2 size={13} /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      <Modal isOpen={!!bookDoctor} onClose={() => { setBookDoctor(null); setBookSuccess(''); setBookError(''); setForm({ date:'', time:'', reason:'' }); }} title={`Book Appointment — ${bookDoctor?.name}`}>
        {bookSuccess ? (
          <div className="alert alert-success" style={{ fontSize: '1rem' }}>✅ {bookSuccess}</div>
        ) : (
          <div>
            <div className="alert alert-info" style={{ marginBottom: 20 }}>
              <strong>{bookDoctor?.specialization}</strong> — Floor {bookDoctor?.floor}, Room {bookDoctor?.roomNumber}
            </div>

            {bookError && <div className="alert alert-error">{bookError}</div>}

            {!isLoggedIn && <div className="alert alert-warning">⚠️ Please <a href="/login">sign in</a> to book an appointment.</div>}

            <div className="form-group">
              <label className="form-label">Appointment Date *</label>
              <input type="date" className={`form-input${formErrors.date ? ' error' : ''}`} value={form.date} min={new Date().toISOString().split('T')[0]} onChange={e => { setForm(f => ({...f, date: e.target.value})); setFormErrors(e2 => ({...e2, date:''})); }} />
              {formErrors.date && <div className="form-error">{formErrors.date}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Preferred Time *</label>
              <select className={`form-select${formErrors.time ? ' error' : ''}`} value={form.time} onChange={e => { setForm(f => ({...f, time: e.target.value})); setFormErrors(e2 => ({...e2, time:''})); }}>
                <option value="">— Select time —</option>
                {['08:00','09:00','10:00','11:00','12:00','14:00','15:00','16:00','17:00'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              {formErrors.time && <div className="form-error">{formErrors.time}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Reason for Visit *</label>
              <textarea className={`form-textarea${formErrors.reason ? ' error' : ''}`} placeholder="Describe your symptoms or reason for appointment..." value={form.reason} onChange={e => { setForm(f => ({...f, reason: e.target.value})); setFormErrors(e2 => ({...e2, reason:''})); }} rows={3} />
              {formErrors.reason && <div className="form-error">{formErrors.reason}</div>}
            </div>

            <div style={{ display:'flex', gap:12 }}>
              <button className="btn btn-primary" style={{ flex:1, justifyContent:'center' }} onClick={handleBook} disabled={booking || !isLoggedIn}>
                {booking ? 'Booking...' : '📅 Confirm Appointment'}
              </button>
              <button className="btn btn-outline" style={{ flex:1, justifyContent:'center' }} onClick={() => handleNavigate(bookDoctor)}>
                🗺️ Navigate to Room
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
