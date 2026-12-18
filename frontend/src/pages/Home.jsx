import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navigation2, Stethoscope, AlertTriangle, Accessibility, ChevronRight } from 'lucide-react';
import './Home.css';

export default function Home() {
  const [imgError, setImgError] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="home">
      {/* ===== HERO SECTION ===== */}
      <section className="hero">
        <div className="hero__bg">
          <div className="hero__bg-overlay" />
          {!imgError && (
            <img
              src="/images/landing-reference.png"
              alt="Hospital Campus"
              className="hero__bg-img"
              onError={() => setImgError(true)}
            />
          )}
          {imgError && (
            <svg className="hero__building" viewBox="0 0 1200 500" preserveAspectRatio="xMidYMid slice">
              <defs>
                <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0a1628" />
                  <stop offset="60%" stopColor="#0d2d6b" />
                  <stop offset="100%" stopColor="#1565c0" />
                </linearGradient>
                <linearGradient id="buildGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1565c0" />
                  <stop offset="100%" stopColor="#0a1628" />
                </linearGradient>
                <linearGradient id="windowGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e3f2fd" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#42a5f5" stopOpacity="0.5" />
                </linearGradient>
              </defs>
              <rect width="1200" height="500" fill="url(#skyGrad)" />
              {Array.from({ length: 30 }, (_, i) => (
                <circle key={i} cx={Math.sin(i * 137.5) * 600 + 600} cy={Math.cos(i * 137.5) * 200 + 100} r="1.5" fill="white" opacity={0.4} />
              ))}
              <rect x="250" y="100" width="700" height="380" rx="4" fill="url(#buildGrad)" />
              <rect x="250" y="100" width="700" height="380" rx="4" fill="none" stroke="rgba(66,165,245,0.3)" strokeWidth="1.5" />
              <line x1="250" y1="220" x2="950" y2="220" stroke="rgba(66,165,245,0.2)" strokeWidth="1" />
              <line x1="250" y1="340" x2="950" y2="340" stroke="rgba(66,165,245,0.2)" strokeWidth="1" />
              {[0,1,2,3,4,5,6,7,8].map(col => [0,1,2].map(row => (
                <rect key={`w${col}${row}`} x={280 + col * 75} y={120 + row * 120} width="45" height="60" rx="4" fill="url(#windowGlow)" opacity={0.6} />
              )))}
              <rect x="540" y="390" width="120" height="90" rx="4" fill="rgba(255,255,255,0.08)" stroke="rgba(66,165,245,0.5)" strokeWidth="1.5" />
              <path d="M540 390 Q600 360 660 390" fill="rgba(66,165,245,0.3)" />
              <g transform="translate(590, 50)">
                <rect x="10" y="0" width="20" height="50" rx="5" fill="#42a5f5" opacity="0.9" />
                <rect x="0" y="15" width="40" height="20" rx="5" fill="#42a5f5" opacity="0.9" />
              </g>
              <rect x="420" y="60" width="360" height="40" rx="20" fill="rgba(21,101,192,0.7)" stroke="rgba(66,165,245,0.5)" strokeWidth="1" />
              <text x="600" y="86" textAnchor="middle" fontSize="18" fontWeight="700" fill="white" fontFamily="Arial">CITY GENERAL HOSPITAL</text>
              <ellipse cx="150" cy="440" rx="60" ry="80" fill="rgba(21,101,192,0.3)" />
              <ellipse cx="1050" cy="440" rx="60" ry="80" fill="rgba(21,101,192,0.3)" />
              <rect x="0" y="470" width="1200" height="30" fill="rgba(10,22,40,0.8)" />
            </svg>
          )}
        </div>

        {/* Hero content */}
        <div className="hero__content container">
          {/* Updated title: Campus Navigator for a Hospital Campus */}
          <h1 className="hero__title animate-fadeInUp" style={{ animationDelay: '0.1s' }}>
            Campus Navigator
            <span className="hero__title-gradient"> for a Hospital Campus</span>
          </h1>

          <div className="hero__ctas animate-fadeInUp" style={{ animationDelay: '0.3s' }}>
            {/* Start Navigation → opens Dashboard */}
            <button
              className="btn btn-primary btn-lg hero__cta-primary"
              onClick={() => navigate('/dashboard')}
            >
              <Navigation2 size={20} /> Start Navigation
            </button>
          </div>

          {/* Stats */}
          <div className="hero__stats animate-fadeInUp" style={{ animationDelay: '0.4s' }}>
            <div className="hero__stat">
              <span className="hero__stat-val">99.9%</span>
              <span className="hero__stat-label">Route Accuracy</span>
            </div>
            <div className="hero__stat-divider" />
            <div className="hero__stat">
              <span className="hero__stat-val">&lt;30s</span>
              <span className="hero__stat-label">Route Calculation</span>
            </div>
            <div className="hero__stat-divider" />
            <div className="hero__stat">
              <span className="hero__stat-val">50+</span>
              <span className="hero__stat-label">Locations Mapped</span>
            </div>
            <div className="hero__stat-divider" />
            <div className="hero__stat">
              <span className="hero__stat-val">3</span>
              <span className="hero__stat-label">Floors Covered</span>
            </div>
          </div>
        </div>

        <div className="hero__scroll">
          <div className="hero__scroll-dot" />
        </div>
      </section>

      {/* ===== THREE KEY FEATURES ===== */}
      <section className="home-features">
        <div className="container">
          <div className="home-features__grid">

            {/* Feature 1 — Smart Doctor Finder */}
            <Link to="/doctors" className="home-feat-card home-feat-card--blue">
              <div className="home-feat-card__icon"><Stethoscope size={28} /></div>
              <h3>Smart Doctor Finder</h3>
              <p>Search doctors by name, department or specialisation. Book an appointment and navigate directly to the consultation room using A*.</p>
              <span className="home-feat-card__cta">Find a Doctor <ChevronRight size={15} /></span>
            </Link>

            {/* Feature 2 — Emergency Route Finder */}
            <Link to="/emergency" className="home-feat-card home-feat-card--red">
              <div className="home-feat-card__icon"><AlertTriangle size={28} /></div>
              <h3>Emergency Route Finder</h3>
              <p>Instantly locate Emergency Room, ICU, Blood Bank and First Aid. The shortest available route is calculated using A* and highlighted on the map.</p>
              <span className="home-feat-card__cta">Emergency Routes <ChevronRight size={15} /></span>
            </Link>

            {/* Feature 3 — Wheelchair Navigation */}
            <Link to="/wheelchair" className="home-feat-card home-feat-card--green">
              <div className="home-feat-card__icon"><Accessibility size={28} /></div>
              <h3>Wheelchair-Friendly Navigation</h3>
              <p>Navigate using only accessible pathways — ramps and elevators. Stairs are automatically excluded and the accessible route is shown in green.</p>
              <span className="home-feat-card__cta">Accessible Routes <ChevronRight size={15} /></span>
            </Link>

          </div>
        </div>
      </section>

    </div>
  );
}
