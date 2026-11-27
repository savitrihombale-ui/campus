import React, { useState, useEffect } from 'react';
import { User, Phone, Mail, Lock, Save } from 'lucide-react';
import { getProfile, updateProfile } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import './UserProfile.css';

export default function UserProfile() {
  const { user, login, token } = useAuth();
  const [form, setForm] = useState({ name: '', phone: '' });
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) setForm({ name: user.name || '', phone: user.phone || '' });
    getProfile().then(r => setForm({ name: r.data.name, phone: r.data.phone || '' })).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await updateProfile(form);
      login(token, { ...user, name: res.data.name });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch { } finally { setLoading(false); }
  };

  return (
    <div className="profile-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">👤 My Profile</div>
          <div className="page-header-subtitle">Manage your account information</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="profile-layout">
            <div className="profile-avatar-card card">
              <div className="profile-avatar">{user?.name?.charAt(0) || 'U'}</div>
              <h3>{user?.name}</h3>
              <p>{user?.email}</p>
              <span className={`badge ${user?.role === 'admin' ? 'badge-orange' : 'badge-blue'}`}>{user?.role}</span>
            </div>

            <div className="card" style={{ padding: 28 }}>
              <h3 style={{ marginBottom: 20 }}>Edit Profile</h3>
              {saved && <div className="alert alert-success">✅ Profile updated!</div>}
              <form onSubmit={handleSave}>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input className="form-input" value={user?.email || ''} disabled style={{ opacity: 0.6 }} />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="form-input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  <Save size={16} /> {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
