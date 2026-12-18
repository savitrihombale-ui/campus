import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, User, LogOut, ChevronDown, Shield, Bell, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAdminNotifications } from '../api/admin';
import { getMyNotifications, markNotificationRead, markAllNotificationsRead } from '../api/notifications';
import './Navbar.css';

/* Pages that show full nav links in the navbar */
const PUBLIC_PATHS = ['/', '/login', '/register'];

const NAV_LINKS = [
  { to: '/',          label: 'Home' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/doctors',   label: 'Find Doctor' },
  { to: '/emergency', label: 'Emergency' },
  { to: '/about',     label: 'About' },
];

export default function Navbar() {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const [scrolled, setScrolled]     = useState(false);
  const [menuOpen, setMenuOpen]     = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen]       = useState(false);
  const [notifications, setNotifications] = useState({ count: 0, items: [] });
  const navigate  = useNavigate();
  const location  = useLocation();

  /* Is this a public (non-sidebar) page? */
  const isPublic = PUBLIC_PATHS.includes(location.pathname);
  const isAdminPage = isAdmin && location.pathname.startsWith('/admin');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Close dropdowns when navigating */
  useEffect(() => { setUserMenuOpen(false); setMenuOpen(false); setNotifOpen(false); }, [location.pathname]);

  /* Load live Admin or Staff/Security notifications */
  useEffect(() => {
    if (isAdminPage) {
      getAdminNotifications()
        .then(res => setNotifications(res.data || { count: 0, items: [] }))
        .catch(() => {});
    } else if (isLoggedIn && !isPublic) {
      getMyNotifications()
        .then(res => {
          const d = res.data || { unreadCount: 0, items: [] };
          setNotifications({
            count: d.unreadCount || 0,
            items: (d.items || []).map(n => ({
              id: n._id,
              notificationId: n._id,
              unread: !n.read,
              severity: n.read ? 'info' : 'moderate',
              title: n.title,
              detail: n.message,
              link: n.link || '/crowd-reporting',
              time: n.createdAt,
            })),
          });
        })
        .catch(() => {});
    }
  }, [isAdminPage, isLoggedIn, isPublic, location.pathname]);

  const handleNotifClick = async (n) => {
    setNotifOpen(false);
    if (n.notificationId) {
      try {
        await markNotificationRead(n.notificationId);
        setNotifications(prev => ({
          ...prev,
          count: Math.max(0, prev.count - (n.unread ? 1 : 0)),
          items: prev.items.map(i => i.id === n.id ? { ...i, unread: false, severity: 'info' } : i),
        }));
      } catch {}
    }
  };

  const handleMarkAllNotifs = async () => {
    try {
      await markAllNotificationsRead();
      if (isAdminPage) {
        const res = await getAdminNotifications();
        setNotifications(res.data || { count: 0, items: [] });
      } else {
        setNotifications(prev => ({ ...prev, count: 0, items: prev.items.map(i => ({ ...i, unread: false, severity: 'info' })) }));
      }
    } catch {}
  };

  const handleLogout = () => { logout(); navigate('/'); };

  const todayShort = new Date().toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <nav className={`navbar${scrolled ? ' navbar--scrolled' : ''}${menuOpen ? ' navbar--open' : ''}`}>
      <div className="navbar__inner">
        {/* ── Logo ── */}
        <Link to="/" className="navbar__logo">
          <div className="navbar__logo-icon">
            <svg viewBox="0 0 32 32" fill="none" width="32" height="32">
              <rect width="32" height="32" rx="8" fill="url(#navLogoGrad)" />
              <path d="M16 7v18M7 16h18" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
              <defs>
                <linearGradient id="navLogoGrad" x1="0" y1="0" x2="32" y2="32">
                  <stop stopColor="#1565c0" />
                  <stop offset="1" stopColor="#42a5f5" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div className="navbar__logo-text">
            <span className="navbar__logo-title">Campus</span>
            <span className="navbar__logo-sub">Navigator</span>
          </div>
        </Link>

        {/* ── Desktop nav links — only on public pages ── */}
        {isPublic && (
          <ul className="navbar__links">
            {NAV_LINKS.map(l => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.to === '/'}
                  className={({ isActive }) =>
                    `navbar__link${isActive ? ' navbar__link--active' : ''}`
                  }
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        )}

        {/* ── App breadcrumb (non-public) ── */}
        {!isPublic && (
          <div className="navbar__breadcrumb">
            <Link to="/" className="navbar__breadcrumb-home">🏥 Home</Link>
            <span className="navbar__breadcrumb-sep">›</span>
            <span className="navbar__breadcrumb-current">
              {({
                '/dashboard': 'Dashboard',
                '/map': 'Navigation Map',
                '/doctors': 'Find Doctor',
                '/emergency': 'Emergency Navigation',
                '/wheelchair': 'Wheelchair Navigation',
                '/voice': 'Voice Assistant',
                '/about': 'About',
                '/profile': 'My Profile',
                '/crowd-reporting': 'Crowd & Incident Reporting',
                '/chatbot': 'Hospital Assistant',
                '/ward-emergency': 'Ward Emergency Assistant',
                '/admin/ward-emergency': 'Ward Emergency Command Centre',
                '/admin': 'Admin Control Centre',
                '/admin/overview': '01 · Hospital Overview Dashboard',
                '/admin/nav-monitor': '02 · Live A* Navigation & Path Monitoring',
                '/admin/route-control': '03 · Smart Route Closure & Alternative Path',
                '/admin/emergency': '04 · Emergency & Safe Route Centre',
                '/admin/elevators': '05 · Elevator & Accessibility Monitoring',
                '/admin/crowd': '06 · Crowd & Congestion Monitoring',
              })[location.pathname] || location.pathname.slice(1).replace(/-/g, ' ').replace(/^\w/, c => c.toUpperCase())}
            </span>
          </div>
        )}

        {/* ── Auth area ── */}
        <div className="navbar__actions">
          {isAdminPage && (
            <div className="navbar__admin-date" title="Current date">
              <Calendar size={14} />
              <span>{todayShort}</span>
            </div>
          )}
          {(isAdminPage || (isLoggedIn && !isPublic)) && (
            <div className="navbar__notif">
              <button
                type="button"
                className="navbar__notif-btn"
                onClick={() => setNotifOpen(o => !o)}
                aria-label="Notifications"
                title={isAdminPage ? 'Operational Alerts' : 'Report Notifications'}
              >
                <Bell size={17} />
                {notifications.count > 0 && (
                  <span className="navbar__notif-badge">{notifications.count}</span>
                )}
              </button>
              {notifOpen && (
                <div className="navbar__notif-dropdown">
                  <div className="navbar__notif-head">
                    <span>{isAdminPage ? 'Operational Alerts' : 'Report Updates'}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="badge badge-blue">{notifications.count}</span>
                      {notifications.count > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllNotifs}
                          style={{ background: 'none', color: '#1565c0', fontSize: '0.72rem', fontWeight: 700 }}
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="navbar__notif-list">
                    {notifications.items.length === 0 ? (
                      <div className="navbar__notif-empty">
                        {isAdminPage ? 'All hospital systems normal.' : 'No notifications yet.'}
                      </div>
                    ) : (
                      notifications.items.map(n => (
                        <Link
                          key={n.id}
                          to={n.link}
                          className={`navbar__notif-item navbar__notif-item--${n.severity}`}
                          onClick={() => handleNotifClick(n)}
                        >
                          <div className="navbar__notif-title">{n.title}</div>
                          <div className="navbar__notif-detail">{n.detail}</div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {isLoggedIn ? (
            <div className="navbar__user">
              <button
                className="navbar__user-btn"
                onClick={() => setUserMenuOpen(o => !o)}
              >
                <div className="navbar__avatar">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <span className="navbar__user-name">{user.name?.split(' ')[0]}</span>
                <ChevronDown size={14} />
              </button>

              {userMenuOpen && (
                <div className="navbar__dropdown">
                  <Link to="/profile" className="navbar__dropdown-item">
                    <User size={16} /> My Profile
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="navbar__dropdown-item navbar__dropdown-item--admin">
                      <Shield size={16} /> Admin Panel
                    </Link>
                  )}
                  <div className="navbar__dropdown-divider" />
                  <button
                    className="navbar__dropdown-item navbar__dropdown-item--danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={16} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login"    className="btn btn-sm navbar__btn-login">Sign In</Link>
              <Link to="/register" className="btn btn-sm btn-primary navbar__btn-register">Register</Link>
            </>
          )}
        </div>

        {/* ── Mobile hamburger (public pages only) ── */}
        {isPublic && (
          <button
            className="navbar__hamburger"
            onClick={() => setMenuOpen(o => !o)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        )}
      </div>

      {/* ── Mobile menu (public pages) ── */}
      {isPublic && (
        <div className={`navbar__mobile${menuOpen ? ' navbar__mobile--open' : ''}`}>
          {NAV_LINKS.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `navbar__mobile-link${isActive ? ' navbar__mobile-link--active' : ''}`
              }
            >
              {l.label}
            </NavLink>
          ))}
          <div className="navbar__mobile-auth">
            {isLoggedIn ? (
              <>
                <Link to="/profile" className="navbar__mobile-link">👤 My Profile</Link>
                {isAdmin && (
                  <Link to="/admin" className="navbar__mobile-link">🛡️ Admin Panel</Link>
                )}
                <button
                  className="btn btn-danger"
                  onClick={handleLogout}
                  style={{ margin: '8px 16px' }}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', gap: 12, padding: '8px 16px' }}>
                <Link to="/login"    className="btn btn-outline">Sign In</Link>
                <Link to="/register" className="btn btn-primary">Register</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
