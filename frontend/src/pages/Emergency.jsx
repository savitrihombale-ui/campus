import React, { useState, useEffect } from 'react';
import { findAstarPath } from '../api/navigation';
import { getLocations } from '../api/locations';
import { submitPosition } from '../api/positions';
import { useAuth } from '../context/AuthContext';
import { getVisitorSessionId } from '../utils/helpers';
import RouteDisplay from '../components/RouteDisplay';
import AStarMap from '../components/AStarMap';
import './Emergency.css';

const EMERGENCY_TYPES = [
  { type: 'emergency', label: 'Emergency Room', icon: '🚨', color: '#d32f2f', dest: 'F1-EMERGENCY' },
  { type: 'icu', label: 'ICU', icon: '❤️', color: '#c62828', dest: 'F3-ICU' },
  { type: 'first-aid', label: 'First Aid', icon: '🩹', color: '#e53935', dest: 'F1-FIRSTAID' },
  { type: 'bloodbank', label: 'Blood Bank', icon: '🩸', color: '#ad1457', dest: 'F1-BLOODBANK' },
  { type: 'exit', label: 'Emergency Exit', icon: '🚪', color: '#f57c00', dest: 'F1-EXIT-1' },
];

export default function Emergency() {
  const [locations, setLocations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [fromCode, setFromCode] = useState('');
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mapFloor, setMapFloor] = useState(1);
  const { user } = useAuth();

  useEffect(() => {
    fetch('/api/locations').then(r => r.json()).then(setLocations).catch(() => {});
  }, []);

  const handleEmergencySelect = async (type) => {
    setSelected(type);
    if (!fromCode) return;
    await calcRoute(fromCode, type.dest);
  };

  const handleFromChange = async (code) => {
    setFromCode(code);
    if (!selected) return;
    await calcRoute(code, selected.dest);
  };

  const calcRoute = async (from, to) => {
    if (!from || !to) return;
    setLoading(true);
    setRoute(null);
    try {
      const res = await findAstarPath({ fromCode: from, toCode: to, wheelchair: false });
      setRoute(res.data);
      // Set map floor to destination floor
      const destLoc = locations.find(l => l.code === to);
      if (destLoc) setMapFloor(destLoc.floor);
      if (res.data?.found) {
        submitPosition({
          visitorId: getVisitorSessionId(user),
          locationCode: from,
          fromCode: from,
          toCode: to,
          wheelchair: false,
          progress: 20,
          method: 'qr',
        }).catch(() => {});
      }
    } catch { } finally { setLoading(false); }
  };

  return (
    <div className="emergency-page page-wrapper">
      <div className="page-header" style={{ background: 'linear-gradient(135deg, #b71c1c, #d32f2f)' }}>
        <div className="container">
          <div className="page-header-title">🚨 Emergency Navigation</div>
          <div className="page-header-subtitle">Select a facility and your location to get the fastest route</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          {/* Warning */}
          <div className="alert alert-error emergency-warning">
            <strong>⚠️ For life-threatening emergencies, call 112 immediately.</strong><br />
            This is a navigation demonstration system, not a replacement for emergency medical services.
          </div>

          {/* Emergency type buttons */}
          <div className="emergency__types">
            {EMERGENCY_TYPES.map(t => (
              <button
                key={t.type}
                className={`emergency__type-btn${selected?.type === t.type ? ' emergency__type-btn--active' : ''}`}
                style={{ '--ec': t.color }}
                onClick={() => handleEmergencySelect(t)}
              >
                <span className="emergency__type-icon">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* From selection */}
          <div className="emergency__from">
            <label className="form-label">📍 Your Current Location</label>
            <select className="form-select" value={fromCode} onChange={e => handleFromChange(e.target.value)}>
              <option value="">— Select your current location —</option>
              {locations.map(l => (
                <option key={l.code} value={l.code}>{l.name} (Floor {l.floor})</option>
              ))}
            </select>
          </div>

          {/* Route result */}
          {selected && fromCode && (
            <div className="emergency__route">
              <h3 className="emergency__route-title" style={{ color: selected.color }}>
                {selected.icon} Fastest Route to {selected.label}
              </h3>
              <RouteDisplay result={route} loading={loading} />
              {route?.found && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    {[1,2,3].map(f => (
                      <button key={f} className={`btn btn-sm ${mapFloor === f ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMapFloor(f)}>
                        Floor {f}
                      </button>
                    ))}
                  </div>
                  <AStarMap locations={locations} route={route} floor={mapFloor} height={260} />
                </div>
              )}
            </div>
          )}

          {(!selected || !fromCode) && (
            <div className="emergency__prompt">
              <div className="emergency__prompt-icon">🏥</div>
              <p>Select an emergency facility type above, then choose your current location to find the fastest route.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
