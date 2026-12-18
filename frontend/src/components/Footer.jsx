import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          {/* Brand */}
          <div className="footer__brand">
            <div className="footer__logo">
              <svg viewBox="0 0 32 32" width="36" height="36">
                <rect width="32" height="32" rx="8" fill="url(#fLogo)" />
                <path d="M16 7v18M7 16h18" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
                <defs>
                  <linearGradient id="fLogo" x1="0" y1="0" x2="32" y2="32">
                    <stop stopColor="#1565c0" /><stop offset="1" stopColor="#42a5f5" />
                  </linearGradient>
                </defs>
              </svg>
              <span>Campus Navigator</span>
            </div>
            <p className="footer__desc">
              Smart hospital navigation system using the A* shortest-path algorithm.
              Find your way across floors, locate doctors, and navigate emergencies with ease.
            </p>
            <div className="footer__badge">⚠️ Demonstration System — Academic Project</div>
          </div>

          {/* Navigation */}
          <div className="footer__col">
            <h4>Navigation</h4>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/map">Hospital Map</Link>
            <Link to="/doctors">Find a Doctor</Link>
            <Link to="/emergency">Emergency Navigation</Link>
            <Link to="/wheelchair">Wheelchair Routes</Link>
            <Link to="/voice">Voice Assistant</Link>
          </div>

          {/* Features */}
          <div className="footer__col">
            <h4>Features</h4>
            <Link to="/map">A* Route Finder</Link>
            <Link to="/emergency">Emergency Routes</Link>
            <Link to="/wheelchair">Accessible Navigation</Link>
            <Link to="/doctors">Doctor Appointments</Link>
            <Link to="/chatbot">Hospital Chatbot</Link>
          </div>

          {/* Info */}
          <div className="footer__col">
            <h4>Project Info</h4>
            <p>🏥 Hospital Campus Navigator</p>
            <p>🎓 Academic Demonstration Project</p>
            <p>🧮 A* Shortest-Path Algorithm</p>
            <p>🚨 Emergency: Call 112</p>
          </div>
        </div>

        <div className="footer__bottom">
          <p>© 2024 Campus Navigator for a Hospital Campus — Demonstration System for academic purposes only.</p>
          <p>Not a replacement for hospital emergency procedures. All data is sample demonstration data.</p>
        </div>
      </div>
    </footer>
  );
}
