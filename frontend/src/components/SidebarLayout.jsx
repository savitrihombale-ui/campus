import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import Sidebar from './Sidebar';
import './SidebarLayout.css';

/**
 * Layout wrapper that renders a collapsible sidebar + main content area.
 * Used for all dashboard/feature pages.
 */
export default function SidebarLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) setMobileOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleToggle = () => {
    if (isMobile) setMobileOpen(o => !o);
    else setCollapsed(c => !c);
  };

  return (
    <div className={`sbl ${collapsed && !isMobile ? 'sbl--collapsed' : ''}`}>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="sbl__backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <div className={`sbl__sidebar ${mobileOpen ? 'sbl__sidebar--open' : ''}`}>
        <Sidebar
          collapsed={collapsed && !isMobile}
          onToggle={handleToggle}
        />
      </div>

      {/* Main area */}
      <div className="sbl__main">
        {/* Mobile top bar */}
        {isMobile && (
          <div className="sbl__topbar">
            <button
              className="sbl__topbar-btn"
              onClick={() => setMobileOpen(o => !o)}
              aria-label="Open menu"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <div className="sbl__topbar-title">
              <svg viewBox="0 0 32 32" width="24" height="24">
                <rect width="32" height="32" rx="8" fill="#1565c0" />
                <path d="M16 7v18M7 16h18" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
              Campus Navigator
            </div>
          </div>
        )}

        {/* Page content */}
        <div className="sbl__content">
          {children}
        </div>
      </div>
    </div>
  );
}
