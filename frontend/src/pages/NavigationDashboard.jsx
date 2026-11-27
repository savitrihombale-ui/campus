import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Navigation2, AlertTriangle, QrCode, Accessibility, Mic,
  Layers, Route, MapPin, Stethoscope, Activity, Users,
  Clock, TrendingUp, Search, ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getLocations } from '../api/locations';
import { getHistory } from '../api/navigation';
import './NavigationDashboard.css';

const QUICK_ACTIONS = [
  { icon: <Navigation2 size={22} />, label: 'Navigation Map',         link: '/map',         color: '#1565c0', bg: '#e3f2fd' },
  { icon: <AlertTriangle size={22}/>, label: 'Emergency Routes',      link: '/emergency',   color: '#d32f2f', bg: '#ffebee' },
  { icon: <QrCode size={22} />,       label: 'QR Position Scan',      link: '/qr-scanner',  color: '#00695c', bg: '#e0f2f1' },
  { icon: <Stethoscope size={22} />,  label: 'Find a Doctor',         link: '/doctors',     color: '#6a1b9a', bg: '#f3e5f5' },
  { icon: <Accessibility size={22}/>, label: 'Wheelchair Routes',     link: '/wheelchair',  color: '#2e7d32', bg: '#e8f5e9' },
  { icon: <Layers size={22} />,       label: 'Multi-Floor Nav',       link: '/multi-floor', color: '#0288d1', bg: '#e1f5fe' },
  { icon: <Mic size={22} />,          label: 'Voice Assistant',       link: '/voice',       color: '#e65100', bg: '#fff3e0' },
  { icon: <Route size={22} />,        label: 'Multi-Destination',     link: '/planner',     color: '#1b5e20', bg: '#f1f8e9' },
  { icon: <MapPin size={22} />,       label: 'Nearby Facilities',     link: '/facilities',  color: '#01579b', bg: '#e1f5fe' },
];

const EMERGENCY_TYPES = [
  { icon: '🚨', label: 'Emergency Room', link: '/emergency', dest: 'F1-EMERGENCY' },
  { icon: '❤️', label: 'ICU',            link: '/emergency', dest: 'F3-ICU' },
  { icon: '🩹', label: 'First Aid',      link: '/emergency', dest: 'F1-FIRSTAID' },
  { icon: '🩸', label: 'Blood Bank',     link: '/emergency', dest: 'F1-BLOODBANK' },
  { icon: '🚪', label: 'Exit',           link: '/emergency', dest: 'F1-EXIT-1' },
];

export default function NavigationDashboard() {
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [locations, setLocations] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [history, setHistory] = useState([]);
  const [currentFloor, setCurrentFloor] = useState(1);
  const [stats] = useState({ locations: 67, floors: 3, features: 10, pathways: 82 });

  useEffect(() => {
    getLocations().then(r => setLocations(r.data)).catch(() => {});
    if (isLoggedIn) {
      getHistory().then(r => setHistory(r.data.slice(0, 5))).catch(() => {});
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (search.trim().length < 2) { setFiltered([]); return; }
    setFiltered(
      locations
        .filter(l => l.name.toLowerCase().includes(search.toLowerCase()) || l.type.includes(search.toLowerCase()))
        .slice(0, 8)
    );
  }, [search, locations]);

  const floorLocs = locations.filter(l => l.floor === currentFloor && l.type !== 'corridor').slice(0, 6);

  return (
    <div className="dash">
      {/* ===== WELCOME HEADER ===== */}
      <div className="dash__header">
        <div className="dash__header-left">
          <h1 className="dash__welcome">
            {isLoggedIn ? `Welcome back, ${user?.name?.split(' ')[0]}! 👋` : 'Hospital Navigation Dashboard'}
          </h1>
          <p className="dash__subtitle">
            Campus Navigator for a Hospital Campus — find your way with precision
          </p>
        </div>
        <div className="dash__header-right">
          <button className="btn btn-primary" onClick={() => navigate('/map')}>
            <Navigation2 size={18} /> Open Map
          </button>
        </div>
      </div>

      {/* ===== STATS ROW ===== */}
      <div className="dash__stats">
        {[
          { val: stats.locations, label: 'Mapped Locations', icon: <MapPin size={18} />, color: '#1565c0' },
          { val: stats.floors,    label: 'Hospital Floors',  icon: <Layers size={18} />, color: '#0288d1' },
          { val: stats.features,  label: 'Smart Features',   icon: <Activity size={18}/>, color: '#6a1b9a' },
          { val: stats.pathways,  label: 'Pathways Mapped',  icon: <Route size={18} />, color: '#2e7d32' },
        ].map((s, i) => (
          <div key={i} className="dash__stat" style={{ '--dc': s.color }}>
            <div className="dash__stat-icon">{s.icon}</div>
            <div>
              <span className="dash__stat-val">{s.val}</span>
              <span className="dash__stat-label">{s.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dash__body">
        {/* ===== LEFT COLUMN ===== */}
        <div className="dash__col dash__col--main">

          {/* Search destination */}
          <div className="dash__card">
            <h3 className="dash__card-title"><Search size={16} /> Search Destination</h3>
            <div className="dash__search-wrap">
              <input
                className="form-input"
                placeholder="Type a room, department or facility name..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {filtered.length > 0 && (
                <div className="dash__search-results">
                  {filtered.map(loc => (
                    <button
                      key={loc._id}
                      className="dash__search-item"
                      onClick={() => {
                        navigate('/map');
                        setSearch('');
                      }}
                    >
                      <span className="dash__search-icon">📍</span>
                      <span>{loc.name}</span>
                      <span className="dash__search-floor">Floor {loc.floor}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick actions grid */}
          <div className="dash__card">
            <h3 className="dash__card-title"><Navigation2 size={16} /> Quick Navigation</h3>
            <div className="dash__quick-grid">
              {QUICK_ACTIONS.map(a => (
                <Link key={a.link} to={a.link} className="dash__quick-item" style={{ '--qa-color': a.color, '--qa-bg': a.bg }}>
                  <div className="dash__quick-icon">{a.icon}</div>
                  <span>{a.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Floor overview */}
          <div className="dash__card">
            <div className="dash__card-header">
              <h3 className="dash__card-title"><Layers size={16} /> Floor Overview</h3>
              <div className="dash__floor-tabs">
                {[1, 2, 3].map(f => (
                  <button
                    key={f}
                    className={`dash__floor-tab${currentFloor === f ? ' dash__floor-tab--active' : ''}`}
                    onClick={() => setCurrentFloor(f)}
                  >
                    Floor {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="dash__floor-locs">
              {floorLocs.length === 0
                ? <p style={{ color: '#90a4ae', fontSize: '0.85rem' }}>Loading locations...</p>
                : floorLocs.map(loc => (
                  <div key={loc._id} className="dash__floor-loc">
                    <span className="dash__floor-loc-dot" />
                    <span className="dash__floor-loc-name">{loc.name}</span>
                    <span className="dash__floor-loc-type">{loc.type}</span>
                  </div>
                ))
              }
              <Link to="/map" className="dash__floor-more">
                View full map <ChevronRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* ===== RIGHT COLUMN ===== */}
        <div className="dash__col dash__col--side">

          {/* Emergency shortcuts */}
          <div className="dash__card dash__card--emergency">
            <h3 className="dash__card-title dash__card-title--emergency">🚨 Emergency Shortcuts</h3>
            <p className="dash__emergency-warn">⚠️ Life-threatening? Call 112 immediately.</p>
            <div className="dash__emergency-list">
              {EMERGENCY_TYPES.map(e => (
                <Link key={e.dest} to={e.link} className="dash__emergency-item">
                  <span>{e.icon}</span>
                  <span>{e.label}</span>
                  <ChevronRight size={14} />
                </Link>
              ))}
            </div>
          </div>

          {/* Recent navigation history */}
          <div className="dash__card">
            <div className="dash__card-header">
              <h3 className="dash__card-title"><Clock size={16} /> Recent Routes</h3>
              {isLoggedIn && (
                <Link to="/history" className="dash__see-all">View all</Link>
              )}
            </div>
            {!isLoggedIn ? (
              <div className="dash__login-prompt">
                <p>Sign in to see your navigation history</p>
                <Link to="/login" className="btn btn-sm btn-primary">Sign In</Link>
              </div>
            ) : history.length === 0 ? (
              <p className="dash__empty-text">No routes yet. <Link to="/map">Start navigating</Link></p>
            ) : (
              <div className="dash__history-list">
                {history.map((h, i) => (
                  <div key={i} className="dash__history-item">
                    <div className="dash__history-route">
                      <span className="dash__history-from">{h.fromName || h.fromCode}</span>
                      <span className="dash__history-arrow">→</span>
                      <span className="dash__history-to">{h.toName || h.toCode}</span>
                    </div>
                    <div className="dash__history-meta">
                      📏 {h.distance}m · ⏱ {h.duration}min
                      {h.wheelchair ? ' · ♿' : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nearby important facilities */}
          <div className="dash__card">
            <div className="dash__card-header">
              <h3 className="dash__card-title"><MapPin size={16} /> Find Nearby</h3>
              <Link to="/facilities" className="dash__see-all">Find more</Link>
            </div>
            <div className="dash__nearby-list">
              {[
                { icon: '💊', label: 'Pharmacy',  link: '/facilities' },
                { icon: '🔬', label: 'Laboratory', link: '/facilities' },
                { icon: '🚻', label: 'Washroom',  link: '/facilities' },
                { icon: '☕', label: 'Cafeteria', link: '/facilities' },
                { icon: '💳', label: 'ATM',       link: '/facilities' },
                { icon: '🛗', label: 'Elevator',  link: '/facilities' },
              ].map((f, i) => (
                <Link key={i} to={f.link} className="dash__nearby-item">
                  <span>{f.icon}</span>
                  <span>{f.label}</span>
                </Link>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
