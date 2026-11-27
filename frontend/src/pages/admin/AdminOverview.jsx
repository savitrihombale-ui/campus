import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Users, Stethoscope, MapPin, Building2, TrendingUp, Ban, Activity, RefreshCw } from 'lucide-react';
import { getAdminStats, getActivity } from '../../api/admin';
import { useToastContext } from '../../context/ToastContext';

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToastContext();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, aRes] = await Promise.all([getAdminStats(), getActivity()]);
      setStats(sRes.data);
      setActivity(aRes.data.slice(0, 10));
    } catch { showToast('Failed to load dashboard data', 'error'); }
    finally { setLoading(false); }
  };

  const statCards = stats ? [
    { icon: <MapPin size={20} />, label: 'Total Locations', value: stats.locations, color: '#1565c0', link: '/admin/locations' },
    { icon: <Building2 size={20} />, label: 'Total Floors', value: stats.floors ?? 3, color: '#0288d1', link: '/admin/locations' },
    { icon: <Stethoscope size={20} />, label: 'Total Doctors', value: stats.doctors, color: '#6a1b9a', link: '/admin/doctors' },
    { icon: <Activity size={20} />, label: 'Total Facilities', value: stats.facilities ?? '—', color: '#00695c', link: '/admin/facilities' },
    { icon: <TrendingUp size={20} />, label: 'Navigations Today', value: stats.todayNavs, color: '#2e7d32', link: '/admin' },
    { icon: <Ban size={20} />, label: 'Blocked Pathways', value: stats.blockedPathways, color: '#d32f2f', link: '/admin/routes' },
  ] : [];

  return (
    <div className="admin page-wrapper">
      <div className="page-header" style={{background: 'linear-gradient(135deg, #263238, #37474f)'}}>
        <div className="container">
          <div className="page-header-title">📊 Admin Dashboard</div>
          <div className="page-header-subtitle">Overview of hospital navigation system statistics</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container-wide">
          {loading ? (
            <div className="loading-container"><div className="spinner" /><p>Loading...</p></div>
          ) : (
            <>
              <div className="admin__stats">
                {statCards.map((s, i) => (
                  <Link key={i} to={s.link} className="admin__stat-card" style={{'--sc': s.color, textDecoration: 'none'}}>
                    <div className="admin__stat-icon">{s.icon}</div>
                    <div>
                      <span className="admin__stat-val">{s.value ?? '—'}</span>
                      <span className="admin__stat-label">{s.label}</span>
                    </div>
                  </Link>
                ))}
              </div>
              <div style={{marginTop: 32}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
                  <h3>Recent Activity</h3>
                  <button className="btn btn-sm btn-outline" onClick={load}><RefreshCw size={14} /> Refresh</button>
                </div>
                {activity.length === 0 ? (
                  <div className="alert alert-info">No activity recorded yet.</div>
                ) : (
                  <div className="admin__activity">
                    {activity.map((a, i) => (
                      <div key={i} className="admin__activity-item">
                        <span style={{fontSize: '0.82rem'}}>{a.fromName || a.fromCode} → {a.toName || a.toCode}</span>
                        <span style={{fontSize: '0.76rem', color: '#90a4ae'}}>{new Date(a.createdAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="alert alert-info" style={{marginTop: 24}}>
                <strong>Quick links:</strong>{' '}
                <Link to="/admin/locations">Locations</Link> ·{' '}
                <Link to="/admin/routes">Routes</Link> ·{' '}
                <Link to="/admin/doctors">Doctors</Link> ·{' '}
                <Link to="/admin/facilities">Facilities</Link> ·{' '}
                <Link to="/admin/messages">Messages</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
