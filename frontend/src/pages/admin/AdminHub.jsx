import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Navigation2, Route as RouteIcon, AlertTriangle,
  ArrowUpDown, Users, ChevronRight, Calendar, ShieldCheck,
  RefreshCw, Radio
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAdminStats } from '../../api/admin';
import './AdminHub.css';

export default function AdminHub() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadStats = () => {
    setLoading(true);
    getAdminStats()
      .then(r => setStats(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
    const timer = setInterval(() => {
      getAdminStats().then(r => setStats(r.data)).catch(() => {});
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const features = [
    {
      num: '01',
      icon: <Activity size={24} />,
      title: 'Hospital Overview Dashboard',
      desc: 'Complete hospital analytics — registered users, visitors, daily/weekly/monthly navigation trends, top departments and searched locations.',
      link: '/admin/overview',
      metric: stats ? `${stats.todayNavs ?? 0} today · ${stats.navigations ?? 0} total` : 'Loading analytics…',
    },
    {
      num: '02',
      icon: <Navigation2 size={24} />,
      title: 'Live A* Navigation & Path Monitoring',
      desc: 'Monitor active visitor navigation sessions, start/destination floors, travel progress, and real A* paths in normal and wheelchair modes.',
      link: '/admin/nav-monitor',
      metric: stats ? `${stats.activeVisitors ?? 0} active session(s)` : 'Loading sessions…',
    },
    {
      num: '03',
      icon: <RouteIcon size={24} />,
      title: 'Smart Route Closure & Alternative Path',
      desc: 'Select pathways on the hospital map, mark corridors as blocked or open, notify affected visitors, and recalculate A* detour routes.',
      link: '/admin/route-control',
      metric: stats ? `${stats.blockedPathways ?? 0} blocked of ${stats.pathways ?? 0} paths` : 'Loading pathways…',
    },
    {
      num: '04',
      icon: <AlertTriangle size={24} />,
      title: 'Emergency & Safe Route Centre',
      desc: 'Locate nearest Emergency Room, ICU, Blood Bank, First Aid, and Emergency Exits with shortest A* routes and active safety alerts.',
      link: '/admin/emergency',
      metric: stats ? `${stats.activeRisks ?? 0} active safety alert(s)` : 'Loading alerts…',
    },
    {
      num: '05',
      icon: <ArrowUpDown size={24} />,
      title: 'Elevator & Accessibility Monitoring',
      desc: 'Track elevator availability (Available, Busy, Out of Service, Maintenance), ramp status, and automatic wheelchair-friendly A* rerouting.',
      link: '/admin/elevators',
      metric: stats ? `${stats.unavailableElevators ?? 0} unavailable elevator(s)` : 'Loading elevators…',
    },
    {
      num: '06',
      icon: <Users size={24} />,
      title: 'Crowd & Congestion Monitoring',
      desc: 'Track floor-wise crowd levels, crowded corridors and waiting zones, visitor/staff reports, and A* crowd-avoidance route suggestions.',
      link: '/admin/crowd',
      metric: stats ? `${stats.highCrowdCount ?? 0} high-crowd alert(s) (24h)` : 'Loading crowd data…',
    },
  ];

  return (
    <div className="ahub">
      {/* Top Hospital Control Banner */}
      <div className="ahub__hero">
        <div className="ahub__hero-decor" aria-hidden="true" />
        <div className="ahub__header-top">
          <div>
            <div className="ahub__eyebrow">
              <Radio size={13} /> HOSPITAL NAVIGATION CONTROL CENTRE
            </div>
            <h1 className="ahub__title">Campus Navigator — Admin Command</h1>
            <p className="ahub__subtitle">
              Welcome back, <strong>{user?.name || 'Administrator'}</strong> · Real-time A* pathfinding, route safety &amp; accessibility operations
            </p>
          </div>
          <div className="ahub__meta">
            <div className="ahub__meta-date">
              <Calendar size={15} /> {today}
            </div>
            <button type="button" className="ahub__refresh-btn" onClick={loadStats} disabled={loading}>
              <RefreshCw size={13} className={loading ? 'ahub__spin' : ''} /> Refresh Telemetry
            </button>
          </div>
        </div>

        {/* Live Telemetry Summary Strip */}
        <div className="ahub__stats">
          <div className="ahub__stat">
            <span className="ahub__stat-val">{stats?.users ?? '—'}</span>
            <span className="ahub__stat-label">Registered Users</span>
          </div>
          <div className="ahub__stat-divider" />
          <div className="ahub__stat">
            <span className="ahub__stat-val">{stats?.visitors ?? '—'}</span>
            <span className="ahub__stat-label">Visitor Accounts</span>
          </div>
          <div className="ahub__stat-divider" />
          <div className="ahub__stat">
            <span className="ahub__stat-val">{stats?.todayNavs ?? '—'}</span>
            <span className="ahub__stat-label">Today&apos;s Navs</span>
          </div>
          <div className="ahub__stat-divider" />
          <div className="ahub__stat">
            <span className="ahub__stat-val">{stats?.activeVisitors ?? '—'}</span>
            <span className="ahub__stat-label">Active Sessions</span>
          </div>
          <div className="ahub__stat-divider" />
          <div className="ahub__stat">
            <span className="ahub__stat-val" style={{ color: (stats?.blockedPathways ?? 0) > 0 ? '#ff8a80' : '#80e27e' }}>
              {stats?.blockedPathways ?? '—'}
            </span>
            <span className="ahub__stat-label">Blocked Paths</span>
          </div>
          <div className="ahub__stat-divider" />
          <div className="ahub__stat">
            <span className="ahub__stat-val">{stats?.locations ?? '—'}</span>
            <span className="ahub__stat-label">Mapped Nodes</span>
          </div>
        </div>
      </div>

      {/* Main White & Light-Blue Content Surface */}
      <div className="ahub__workspace">
        <div className="ahub__section-bar">
          <div>
            <span className="ahub__section-tag">Core Admin Modules</span>
            <h2 className="ahub__section-heading">Select an Operations Module (01 – 06)</h2>
          </div>
          <div className="ahub__status-pill">
            <ShieldCheck size={15} /> MongoDB &amp; A* Engine Connected
          </div>
        </div>

        {/* Equal-height 01-06 Numbered Cards */}
        <div className="ahub__cards">
          {features.map(f => (
            <Link key={f.num} to={f.link} className={`ahub__card ahub__card--${f.num}`}>
              <div className="ahub__card-watermark" aria-hidden="true">{f.num}</div>
              <div className="ahub__card-top">
                <div className="ahub__card-icon">{f.icon}</div>
                <span className="ahub__card-badge">{f.num}</span>
              </div>
              <h3 className="ahub__card-title">{f.title}</h3>
              <p className="ahub__card-desc">{f.desc}</p>
              <div className="ahub__card-footer">
                <span className="ahub__card-metric">{f.metric}</span>
                <span className="ahub__card-link">
                  Open <ChevronRight size={15} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
