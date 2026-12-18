/**
 * QR Navigation Page — /qr-nav
 *
 * Shows QR scan status (from / to), calculates A* route,
 * displays map link and voice guidance.
 *
 * Users scan QR codes with their phone Camera → /scan → redirected here.
 * No in-website camera — purely URL-based.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle, Circle, QrCode, Navigation2, RotateCcw,
  Volume2, VolumeX, ChevronRight, Loader, MapPin, Layers
} from 'lucide-react';
import QRCode from 'qrcode';
import { getLocations } from '../api/locations';
import { findAstarPath } from '../api/navigation';
import { useNavigation } from '../context/NavigationContext';
import { readQrSession, clearQrSession } from './QRScanHandler';
import './QRNavPage.css';

/* ── Voice ── */
const VOICE_LANGS = [
  { code: 'en-US', label: 'English',         flag: '🇬🇧' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ',           flag: '🇮🇳' },
];

const KN_STEPS = {
  'Walk':     'ನಡೆಯಿರಿ',
  'Take elevator': 'ಲಿಫ್ಟ್ ತೆಗೆಕೊಳ್ಳಿ',
  'Use stairs':    'ಮೆಟ್ಟಿಲು ಬಳಸಿ',
  'Start at':      'ಪ್ರಾರಂಭ',
  'Arrive at':     'ತಲುಪಿದ್ದೀರಿ',
};

function translateStep(step, isKn) {
  if (!isKn) return step;
  let s = step.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  for (const [en, kn] of Object.entries(KN_STEPS)) {
    s = s.replace(new RegExp(en, 'i'), kn);
  }
  return s;
}

export default function QRNavPage() {
  const navigate = useNavigate();
  const { setSelectedFrom, setSelectedTo, setCurrentFloor, setWheelchair } = useNavigation();

  const [locations, setLocations]   = useState([]);
  const [session, setSession]       = useState({ fromCode:'', fromName:'', toCode:'', toName:'' });
  const [route, setRoute]           = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [currentStep, setCurrentStep]  = useState(0);
  const [speaking, setSpeaking]        = useState(false);
  const [voiceLang, setVoiceLang]      = useState('en-US');
  const [voiceOn, setVoiceOn]          = useState(true);
  const [wheelchair, setWheelchairLocal] = useState(false);
  const [currentFloorView, setCurrentFloorView] = useState(1);
  const [qrPreviews, setQrPreviews]  = useState({ from: '', to: '' });
  const [genLoading, setGenLoading]  = useState(false);

  const BASE_URL = window.location.origin; // e.g. http://localhost:5173

  const isKn = voiceLang === 'kn-IN';

  /* ── Load locations + restore session ── */
  useEffect(() => {
    getLocations().then(r => setLocations(r.data)).catch(() => {});
    const s = readQrSession();
    setSession(s);
    if (s.fromCode) { setSelectedFrom(s.fromCode); setCurrentFloor(1); }
    if (s.toCode)   setSelectedTo(s.toCode);
  }, []);

  /* ── Auto-calculate when both are set ── */
  useEffect(() => {
    if (session.fromCode && session.toCode) calcRoute();
  }, [session.fromCode, session.toCode, wheelchair]);

  /* ── Sync session from localStorage when user returns from /scan ── */
  useEffect(() => {
    const onFocus = () => {
      const s = readQrSession();
      setSession(s);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  /* ── A* route calculation ── */
  const calcRoute = async () => {
    setRouteLoading(true);
    setRoute(null);
    try {
      const res = await findAstarPath({ fromCode: session.fromCode, toCode: session.toCode, wheelchair });
      setRoute(res.data);
      setCurrentStep(0);
      const toLoc = locations.find(l => l.code === session.toCode);
      if (toLoc) setCurrentFloorView(toLoc.floor);
      if (voiceOn && res.data.found) speakStep(0, res.data.instructions);
    } catch { /* ignore */ }
    finally { setRouteLoading(false); }
  };

  /* ── Voice ── */
  const speak = (text, lang) => {
    if (!voiceOn || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(translateStep(text, lang === 'kn-IN'));
    u.lang  = lang;
    u.rate  = 0.9;
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(v => v.lang === lang) || voices.find(v => v.lang.startsWith(lang.split('-')[0]));
    if (v) u.voice = v;
    u.onstart = () => setSpeaking(true);
    u.onend   = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  };

  const speakStep = (idx, instructions) => {
    const list = instructions || route?.instructions || [];
    if (!list[idx]) return;
    speak(list[idx], voiceLang);
    setCurrentStep(idx);
  };

  /* ── Build printable QR code previews for phone scanning ── */
  const buildQrPreviews = async () => {
    if (!session.fromCode && !session.toCode) return;
    setGenLoading(true);
    try {
      const opts = { width: 200, margin: 2, errorCorrectionLevel: 'H', color: { dark: '#0a1628', light: '#ffffff' } };
      if (session.fromCode) {
        const url = `${BASE_URL}/scan?loc=${encodeURIComponent(session.fromCode)}&role=from`;
        const img = await QRCode.toDataURL(url, opts);
        setQrPreviews(p => ({ ...p, from: img }));
      }
      if (session.toCode) {
        const url = `${BASE_URL}/scan?loc=${encodeURIComponent(session.toCode)}&role=to`;
        const img = await QRCode.toDataURL(url, opts);
        setQrPreviews(p => ({ ...p, to: img }));
      }
    } catch { /* ignore */ }
    finally { setGenLoading(false); }
  };

  /* ── Reset ── */
  const reset = () => {
    clearQrSession();
    setSession({ fromCode:'', fromName:'', toCode:'', toName:'' });
    setRoute(null);
    setQrPreviews({ from: '', to: '' });
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  /* ── Helpers ── */
  const scanFromUrl = `${BASE_URL}/scan?loc=LOCATION_CODE&role=from`;
  const fromLoc = locations.find(l => l.code === session.fromCode);
  const toLoc   = locations.find(l => l.code === session.toCode);
  const bothScanned = !!session.fromCode && !!session.toCode;

  return (
    <div className="qrnav page-wrapper">
      <div className="page-header" style={{ background: 'linear-gradient(135deg, #0a1628, #1565c0)' }}>
        <div className="container">
          <div className="page-header-title">📱 QR Code Navigation</div>
          <div className="page-header-subtitle">
            Scan QR codes with your phone Camera to navigate the hospital campus
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">

          {/* ── How it works ── */}
          <div className="qrnav__howto">
            <div className="qrnav__step-pill">
              <span className="qrnav__step-num">1</span>
              <span>Open Phone Camera</span>
            </div>
            <ChevronRight size={16} className="qrnav__arrow" />
            <div className="qrnav__step-pill">
              <span className="qrnav__step-num">2</span>
              <span>Scan Starting Location QR</span>
            </div>
            <ChevronRight size={16} className="qrnav__arrow" />
            <div className="qrnav__step-pill">
              <span className="qrnav__step-num">3</span>
              <span>Scan Destination QR</span>
            </div>
            <ChevronRight size={16} className="qrnav__arrow" />
            <div className="qrnav__step-pill qrnav__step-pill--final">
              <span className="qrnav__step-num">4</span>
              <span>A* Route Calculated!</span>
            </div>
          </div>

          <div className="qrnav__layout">
            {/* ── LEFT: Status + Voice ── */}
            <div className="qrnav__sidebar">

              {/* QR Scan Status */}
              <div className="qrnav__status-card">
                <div className="qrnav__status-title">📍 Scan Status</div>

                {/* FROM */}
                <div className={`qrnav__loc-row ${session.fromCode ? 'qrnav__loc-row--done' : ''}`}>
                  {session.fromCode ? <CheckCircle size={22} className="qrnav__check" /> : <Circle size={22} className="qrnav__circle" />}
                  <div className="qrnav__loc-info">
                    <div className="qrnav__loc-label">Starting Location</div>
                    <div className={`qrnav__loc-name ${!session.fromCode ? 'qrnav__loc-name--empty' : ''}`}>
                      {session.fromName || 'Not Scanned'}
                    </div>
                    {fromLoc && <div className="qrnav__loc-floor">Floor {fromLoc.floor}</div>}
                  </div>
                  {session.fromCode && (
                    <button className="qrnav__clear-btn" title="Clear" onClick={() => {
                      localStorage.removeItem('hcn_qr_from');
                      localStorage.removeItem('hcn_qr_from_name');
                      setSession(s => ({ ...s, fromCode: '', fromName: '' }));
                      setRoute(null);
                    }}>✕</button>
                  )}
                </div>

                {/* TO */}
                <div className={`qrnav__loc-row ${session.toCode ? 'qrnav__loc-row--done' : ''}`}>
                  {session.toCode ? <CheckCircle size={22} className="qrnav__check" /> : <Circle size={22} className="qrnav__circle" />}
                  <div className="qrnav__loc-info">
                    <div className="qrnav__loc-label">Destination</div>
                    <div className={`qrnav__loc-name ${!session.toCode ? 'qrnav__loc-name--empty' : ''}`}>
                      {session.toName || 'Not Scanned'}
                    </div>
                    {toLoc && <div className="qrnav__loc-floor">Floor {toLoc.floor}</div>}
                  </div>
                  {session.toCode && (
                    <button className="qrnav__clear-btn" title="Clear" onClick={() => {
                      localStorage.removeItem('hcn_qr_to');
                      localStorage.removeItem('hcn_qr_to_name');
                      setSession(s => ({ ...s, toCode: '', toName: '' }));
                      setRoute(null);
                    }}>✕</button>
                  )}
                </div>

                {/* Scan hint */}
                {!session.fromCode && (
                  <div className="qrnav__hint">
                    📸 Scan the <strong>Starting Location</strong> QR code with your phone Camera first.
                  </div>
                )}
                {session.fromCode && !session.toCode && (
                  <div className="qrnav__hint qrnav__hint--step2">
                    📸 Now scan the <strong>Destination</strong> QR code with your phone Camera.
                  </div>
                )}

                {/* Reset button */}
                {(session.fromCode || session.toCode) && (
                  <button className="btn btn-sm btn-outline" onClick={reset} style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}>
                    <RotateCcw size={14} /> Start Over
                  </button>
                )}
              </div>

              {/* Manual override (fallback if QR print unavailable) */}
              <div className="qrnav__manual">
                <div className="qrnav__manual__title">⌨️ Manual Selection (fallback)</div>
                <div className="form-group">
                  <label className="form-label">🟢 Starting Location</label>
                  <select className="form-select" value={session.fromCode}
                    onChange={e => {
                      const loc = locations.find(l => l.code === e.target.value);
                      const s = { fromCode: e.target.value, fromName: loc?.name || '' };
                      localStorage.setItem('hcn_qr_from', s.fromCode);
                      localStorage.setItem('hcn_qr_from_name', s.fromName);
                      setSession(prev => ({ ...prev, ...s }));
                    }}>
                    <option value="">— Not Scanned —</option>
                    {locations.filter(l => l.type !== 'corridor').map(l => (
                      <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">🔴 Destination</label>
                  <select className="form-select" value={session.toCode}
                    onChange={e => {
                      const loc = locations.find(l => l.code === e.target.value);
                      const s = { toCode: e.target.value, toName: loc?.name || '' };
                      localStorage.setItem('hcn_qr_to', s.toCode);
                      localStorage.setItem('hcn_qr_to_name', s.toName);
                      setSession(prev => ({ ...prev, ...s }));
                    }}>
                    <option value="">— Not Scanned —</option>
                    {locations.filter(l => l.type !== 'corridor').map(l => (
                      <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                    ))}
                  </select>
                </div>
                <label className="imap__toggle">
                  <input type="checkbox" checked={wheelchair} onChange={e => setWheelchairLocal(e.target.checked)} />
                  <div className="imap__toggle-track" />
                  <span>♿ Wheelchair Mode</span>
                </label>
              </div>

              {/* Voice controls */}
              <div className="qrnav__voice">
                <div className="qrnav__voice__title">🎙️ Voice Guidance</div>
                <div className="qrnav__voice__langs">
                  {VOICE_LANGS.map(l => (
                    <button key={l.code}
                      className={`voice-lang-btn${voiceLang === l.code ? ' voice-lang-btn--active' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => setVoiceLang(l.code)}
                    >
                      {l.flag} {l.label}
                    </button>
                  ))}
                </div>
                <button className="btn btn-sm btn-outline" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => { setVoiceOn(v => !v); window.speechSynthesis.cancel(); }}>
                  {voiceOn ? <><Volume2 size={14} /> Voice ON</> : <><VolumeX size={14} /> Voice OFF</>}
                </button>
              </div>
            </div>

            {/* ── RIGHT: Route + Map ── */}
            <div className="qrnav__main">

              {/* Find route button */}
              {bothScanned && !route && !routeLoading && (
                <button className="btn btn-primary btn-lg qrnav__find-btn" onClick={calcRoute}>
                  <Navigation2 size={20} /> Calculate A* Route
                </button>
              )}

              {routeLoading && (
                <div className="loading-container">
                  <div className="spinner" />
                  <p>Calculating shortest route with A*…</p>
                </div>
              )}

              {route && (
                <>
                  {/* Route summary */}
                  {route.found ? (
                    <div className="qrnav__route-banner qrnav__route-banner--found">
                      ✅ Route Found: <strong>{route.totalDistance}m</strong> · <strong>{route.estimatedTime} min</strong> walk
                      {wheelchair && ' · ♿ Accessible'}
                    </div>
                  ) : (
                    <div className="qrnav__route-banner qrnav__route-banner--notfound">
                      🚫 No route available. Some corridors may be blocked.
                    </div>
                  )}

                  {/* Floor tabs */}
                  {route.found && (
                    <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                      {[1,2,3].map(f => (
                        <button key={f}
                          className={`btn btn-sm ${currentFloorView === f ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => setCurrentFloorView(f)}>
                          <Layers size={13} /> Floor {f}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* SVG mini route map */}
                  {route.found && (
                    <div className="qrnav__map-wrap">
                      <svg viewBox="0 0 800 400" style={{ width: '100%', display: 'block', background: '#f4f9ff' }}>
                        <rect x="10" y="10" width="780" height="380" rx="12" fill="#f4f9ff" stroke="#bbdefb" strokeWidth="1.5" />
                        {/* Rooms for this floor */}
                        {locations
                          .filter(l => l.floor === currentFloorView && l.type !== 'corridor')
                          .map(loc => {
                            const onRoute = route.path?.includes(loc.code);
                            const isStart = loc.code === session.fromCode;
                            const isDest  = loc.code === session.toCode;
                            return (
                              <g key={loc.code} transform={`translate(${loc.x - 38}, ${loc.y - 20})`}>
                                <rect width="76" height="40" rx="7"
                                  fill={isStart ? '#c8e6c9' : isDest ? '#ffcdd2' : onRoute ? '#e3f2fd' : '#f4f7fb'}
                                  stroke={isStart ? '#2e7d32' : isDest ? '#d32f2f' : onRoute ? '#1565c0' : '#bbdefb'}
                                  strokeWidth={isStart || isDest ? 2.5 : onRoute ? 2 : 1}
                                />
                                <text x="38" y="17" textAnchor="middle" fontSize="8" fontWeight="700"
                                  fill={isStart ? '#2e7d32' : isDest ? '#d32f2f' : onRoute ? '#1565c0' : '#546e7a'}>
                                  {loc.name.length > 10 ? loc.name.slice(0, 9) + '…' : loc.name}
                                </text>
                                <text x="38" y="31" textAnchor="middle" fontSize="6.5" fill="#90a4ae">{loc.code}</text>
                              </g>
                            );
                          })}

                        {/* Route line segments */}
                        {(() => {
                          const pathDetails = (route.pathDetails || []).filter(l => l.floor === currentFloorView);
                          const segs = [];
                          for (let i = 0; i < pathDetails.length - 1; i++) {
                            segs.push(
                              <line key={i}
                                x1={pathDetails[i].x} y1={pathDetails[i].y}
                                x2={pathDetails[i+1].x} y2={pathDetails[i+1].y}
                                stroke={wheelchair ? '#2e7d32' : '#1565c0'}
                                strokeWidth="5" strokeLinecap="round" opacity="0.85"
                                strokeDasharray="12"
                              />
                            );
                          }
                          return segs;
                        })()}
                      </svg>
                    </div>
                  )}

                  {/* Directions */}
                  {route.found && (
                    <div className="qrnav__directions">
                      <div className="qrnav__dir-title">📋 Turn-by-Turn Directions</div>
                      {route.instructions?.map((step, i) => (
                        <div key={i}
                          className={`qrnav__dir-step${i === currentStep ? ' qrnav__dir-step--current' : ''}`}
                          onClick={() => speakStep(i)}>
                          <span className="qrnav__dir-num">{i + 1}</span>
                          <span className="qrnav__dir-text">
                            {isKn ? translateStep(step, true) : step}
                          </span>
                          {i === currentStep && speaking && <Volume2 size={14} style={{ color: 'var(--medical-blue)', flexShrink: 0 }} />}
                        </div>
                      ))}

                      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                        <button className="btn btn-primary btn-sm" onClick={() => speakStep(0)}>
                          <Volume2 size={14} /> Read Directions
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => navigate('/map')}>
                          <Navigation2 size={14} /> Open Full Map
                        </button>
                        <button className="btn btn-sm btn-outline" onClick={calcRoute}>
                          <RotateCcw size={13} /> Recalculate
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* QR code previews for printing */}
              <div className="qrnav__qr-preview">
                <div className="qrnav__qr-preview__title">
                  <QrCode size={16} /> QR Code Scan Links
                  <button className="btn btn-sm btn-outline" onClick={buildQrPreviews} disabled={genLoading}>
                    {genLoading ? <Loader size={12} className="qrsh__spin" /> : '🔄'} Generate
                  </button>
                </div>
                <div className="qrnav__qr-preview__grid">
                  {(['from','to']).map(role => (
                    <div key={role} className="qrnav__qr-item">
                      <div className="qrnav__qr-label">
                        {role === 'from' ? '🟢 Starting Location' : '🔴 Destination'}
                        <br />
                        <strong>{role === 'from' ? (session.fromName || '—') : (session.toName || '—')}</strong>
                      </div>
                      {qrPreviews[role] ? (
                        <>
                          <img src={qrPreviews[role]} alt={`QR for ${role}`} className="qrnav__qr-img" />
                          <a className="btn btn-sm btn-outline" href={qrPreviews[role]} download={`qr-${role}.png`}>
                            ⬇ Download
                          </a>
                        </>
                      ) : (
                        <div className="qrnav__qr-placeholder">
                          Click "Generate" to create QR code for phone scanning
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="qrnav__qr-hint">
                  💡 Generate QR codes above, then print and place them at hospital locations.
                  Visitors scan them with their phone Camera to set their location automatically.
                </p>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
