import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Map, Stethoscope, AlertTriangle,
  Accessibility, Mic, Shield, MapPin, Route, Building2, Mail,
  User, ChevronLeft, ChevronRight, LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

const USER_NAV_ITEMS = [
  { icon: <LayoutDashboard size={18} />, label: 'Dashboard',         path: '/dashboard' },
  { icon: <Map size={18} />,             label: 'Navigation Map',    path: '/map' },
  { icon: <Stethoscope size={18} />,     label: 'Find Doctor',       path: '/doctors' },
  { icon: <AlertTriangle size={18} />,   label: 'Emergency Nav',     path: '/emergency' },
  { icon: <Accessibility size={18} />,   label: 'Wheelchair Nav',    path: '/wheelchair' },
  { icon: <Mic size={18} />,             label: 'Voice Assistant',   path: '/voice' },
];

const ADMIN_NAV_ITEMS = [
  { icon: <Shield size={18} />,    label: 'Admin Dashboard',      path: '/admin' },
  { icon: <MapPin size={18} />,    label: 'Location & Floor Mgmt',path: '/admin/locations' },
  { icon: <Route size={18} />,     label: 'Route Management',     path: '/admin/routes' },
  { icon: <Stethoscope size={18}/>,label: 'Doctor & Dept Mgmt',   path: '/admin/doctors' },
  { icon: <Building2 size={18} />, label: 'Facilities Mgmt',      path: '/admin/facilities' },
  { icon: <Mail size={18} />,      label: 'Contact Messages',     path: '/admin/messages' },
];

export default function Sidebar({ collapsed, onToggle }) {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/'); };

  const visibleItems = isAdmin ? ADMIN_NAV_ITEMS : USER_NAV_ITEMS;

  return (
    <aside className={`sidebar${collapsed ? ' sidebar--collapsed' : ''}`}>
      {/* Sidebar header */}
      <div className="sidebar__header">
        {!collapsed && (
          <div className="sidebar__brand">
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
              <span className="sidebar__brand-sub">Navigator</span>
            </div>
          </div>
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
            <span className="sidebar__user-role">{user?.role}</span>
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
            title={collapsed ? item.label : ''}
          >
            <span className="sidebar__item-icon">{item.icon}</span>
            {!collapsed && <span className="sidebar__item-label">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="sidebar__footer">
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
