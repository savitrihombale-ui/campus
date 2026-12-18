import React from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Map, Stethoscope, AlertTriangle,
  Accessibility, Mic, Route as RouteIcon,
  User, ChevronLeft, ChevronRight, LogOut,
  Activity, Navigation2, ArrowUpDown, Users, ShieldAlert, MessageCircle, PhoneCall
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

const USER_NAV_ITEMS = [
  { icon: <LayoutDashboard size={18} />, label: 'Dashboard',                   path: '/dashboard' },
  { icon: <Map size={18} />,             label: 'Navigation Map',              path: '/map' },
  { icon: <Stethoscope size={18} />,     label: 'Find Doctor',                 path: '/doctors' },
  { icon: <AlertTriangle size={18} />,   label: 'Emergency Nav',               path: '/emergency' },
  { icon: <PhoneCall size={18} />,       label: 'Ward Emergency Assistant',    path: '/ward-emergency' },
  { icon: <Accessibility size={18} />,   label: 'Wheelchair Nav',              path: '/wheelchair' },
  { icon: <Mic size={18} />,             label: 'Voice Assistant',             path: '/voice' },
  { icon: <MessageCircle size={18} />,   label: 'Hospital Assistant',          path: '/chatbot' },
  { icon: <ShieldAlert size={18} />,     label: 'Crowd & Incident Reporting',  path: '/crowd-reporting' },
];

const ADMIN_NAV_ITEMS = [
  { num: '01', icon: <Activity size={18} />,      label: 'Hospital Overview Dashboard',          path: '/admin/overview' },
  { num: '02', icon: <Navigation2 size={18} />,   label: 'Live A* Navigation & Path Monitoring', path: '/admin/nav-monitor' },
  { num: '03', icon: <RouteIcon size={18} />,     label: 'Smart Route Closure & Alternative Path', path: '/admin/route-control' },
  { num: '04', icon: <AlertTriangle size={18}/>,  label: 'Emergency & Safe Route Centre',        path: '/admin/emergency' },
  { num: '05', icon: <ArrowUpDown size={18} />,   label: 'Elevator & Accessibility Monitoring',  path: '/admin/elevators' },
  { num: '06', icon: <Users size={18} />,         label: 'Crowd & Congestion Monitoring',        path: '/admin/crowd' },
  {            icon: <PhoneCall size={18} />,     label: 'Ward Emergency Command',               path: '/admin/ward-emergency' },
  {            icon: <MessageCircle size={18} />, label: 'Hospital Assistant',                   path: '/chatbot' },
];

export default function Sidebar({ collapsed, onToggle }) {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => { logout(); navigate('/'); };

  const visibleItems = isAdmin ? ADMIN_NAV_ITEMS : USER_NAV_ITEMS;
  const isAdminRoute = isAdmin && location.pathname.startsWith('/admin');

  return (
    <aside className={`sidebar${collapsed ? ' sidebar--collapsed' : ''}${isAdmin ? ' sidebar--admin' : ''}`}>
      {/* Sidebar header */}
      <div className="sidebar__header">
        {!collapsed && (
          <Link to={isAdmin ? '/admin' : '/dashboard'} className="sidebar__brand" title={isAdmin ? 'Admin Control Centre' : 'Dashboard'}>
            <div className="sidebar__logo">
              <svg viewBox="0 0 32 32" width="28" height="28">
                <rect width="32" height="32" rx="8" fill="url(#sbLogoGrad)" />
                <path d="M16 7v18M7 16h18" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
                <defs>
                  <linearGradient id="sbLogoGrad" x1="0" y1="0" x2="32" y2="32">
                    <stop stopColor="#1565c0" /><stop offset="1" stopColor="#42a5f5" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div>
              <span className="sidebar__brand-title">Campus</span>
              <span className="sidebar__brand-sub">{isAdmin ? 'Admin Centre' : 'Navigator'}</span>
            </div>
          </Link>
        )}
        <button className="sidebar__toggle-btn" onClick={onToggle} aria-label="Toggle sidebar">
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* User info */}
      {isLoggedIn && !collapsed && (
        <div className="sidebar__user">
          <div className="sidebar__user-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <div className="sidebar__user-info">
            <span className="sidebar__user-name">{user?.name}</span>
            <span className="sidebar__user-role">{isAdmin ? 'Hospital Administrator' : user?.role}</span>
          </div>
        </div>
      )}
      {isLoggedIn && collapsed && (
        <div className="sidebar__user sidebar__user--collapsed">
          <div className="sidebar__user-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
        </div>
      )}

      {/* Nav items */}
      <nav className="sidebar__nav">
        {visibleItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => `sidebar__item${isActive ? ' sidebar__item--active' : ''}`}
            title={collapsed ? (item.num ? `${item.num} · ${item.label}` : item.label) : ''}
          >
            {item.num ? (
              <span className="sidebar__item-num">{item.num}</span>
            ) : null}
            <span className="sidebar__item-icon">{item.icon}</span>
            {!collapsed && <span className="sidebar__item-label">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="sidebar__footer">
        {isAdminRoute && !collapsed && location.pathname !== '/admin' && (
          <Link to="/admin" className="sidebar__item sidebar__item--hub">
            <span className="sidebar__item-icon"><LayoutDashboard size={17} /></span>
            <span className="sidebar__item-label">01–06 Control Hub</span>
          </Link>
        )}
        {isLoggedIn ? (
          <button className="sidebar__item sidebar__item--logout" onClick={handleLogout} title={collapsed ? 'Sign Out' : ''}>
            <span className="sidebar__item-icon"><LogOut size={18} /></span>
            {!collapsed && <span className="sidebar__item-label">Sign Out</span>}
          </button>
        ) : (
          <NavLink to="/login" className="sidebar__item" title={collapsed ? 'Sign In' : ''}>
            <span className="sidebar__item-icon"><User size={18} /></span>
            {!collapsed && <span className="sidebar__item-label">Sign In</span>}
          </NavLink>
        )}
      </div>
    </aside>
  );
}
