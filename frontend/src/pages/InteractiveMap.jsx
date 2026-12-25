import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navigation2, Accessibility, RotateCcw, Layers, MapPin as MapPinIcon } from 'lucide-react';
import HospitalMap from '../components/HospitalMap';
import RouteDisplay from '../components/RouteDisplay';
import { getLocations } from '../api/locations';
import { findAstarPath, saveHistory } from '../api/navigation';
import { getNearestFacility } from '../api/facilities';
import { submitPosition } from '../api/positions';
import { startSession } from '../api/sessions';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { getVisitorSessionId } from '../utils/helpers';
import './InteractiveMap.css';

// Static floor pathways map (populated from seed data structure)
const FLOOR_NAMES = { 1: 'Ground Floor', 2: 'First Floor', 3: 'Second Floor' };

export default function InteractiveMap() {
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [loading, setLoading] = useState(true);
  const [routeLoading, setRouteLoading] = useState(false);
  const [route, setRoute] = useState(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('from'); // 'from' | 'to'

  const [nearbyType, setNearbyType] = useState('');
  const [nearbyResults, setNearbyResults] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  const { user } = useAuth();
  const { currentFloor, setCurrentFloor, wheelchair, setWheelchair, selectedFrom, setSelectedFrom, selectedTo, setSelectedTo } = useNavigation();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [locsRes, pwRes] = await Promise.all([
        fetch('/api/locations').then(r => r.json()),
        fetch('/api/pathways').then(r => r.json()),
      ]);
      setLocations(locsRes);
      // Flatten pathways to use codes
      const pws = pwRes.map(pw => ({
        _id: pw._id,
        from: pw.from?.code || pw.from,
        to: pw.to?.code || pw.to,
        distance: pw.distance,
        accessible: pw.accessible,
        blocked: pw.blocked,
        type: pw.type,
        bidirectional: pw.bidirectional,
      }));
      setPathways(pws);
    } catch (e) {
      setError('Could not load map data. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = useCallback((loc) => {
    if (mode === 'from') {
      setSelectedFrom(loc.code);
      setCurrentFloor(loc.floor);
      setMode('to');
    } else {
      setSelectedTo(loc.code);
      setCurrentFloor(loc.floor);
    }
  }, [mode, setSelectedFrom, setSelectedTo, setCurrentFloor]);

  const handleFindRoute = async () => {
    if (!selectedFrom || !selectedTo) {
      setError('Please select both a start and destination location.');
      return;
    }
    setError('');
    setRouteLoading(true);
    try {
      const res = await findAstarPath({ fromCode: selectedFrom, toCode: selectedTo, wheelchair });
      setRoute(res.data);
      // Save to history (anonymous ok)
      const fromLoc = locations.find(l => l.code === selectedFrom);
      const toLoc = locations.find(l => l.code === selectedTo);
      saveHistory({
        fromName: fromLoc?.name || selectedFrom,
        toName: toLoc?.name || selectedTo,
        fromCode: selectedFrom,
        toCode: selectedTo,
        distance: res.data.totalDistance,
        duration: res.data.estimatedTime,
        wheelchair,
        route: res.data.path || [],
      }).catch(() => {});
      if (res.data.found) {
        const fromLoc2 = locations.find(l => l.code === selectedFrom);
        const toLoc2   = locations.find(l => l.code === selectedTo);
        startSession({
          fromCode: selectedFrom,
          fromName: fromLoc2?.name || selectedFrom,
          toCode: selectedTo,
          toName: toLoc2?.name || selectedTo,
          currentFloor: fromLoc2?.floor || 1,
          wheelchair,
        }).catch(() => {});
        submitPosition({
          visitorId: getVisitorSessionId(user),
          locationCode: selectedFrom,
          fromCode: selectedFrom,
          toCode: selectedTo,
          wheelchair,
          progress: 15,
          method: 'qr',
        }).catch(() => {});
      }
    } catch (e) {
      setError('Route calculation failed. Please try again.');
    } finally {
      setRouteLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedFrom(null);
    setSelectedTo(null);
    setRoute(null);
    setError('');
    setMode('from');
  };

  const floorLocs = locations.filter(l => l.floor === currentFloor);
  const floorPws = pathways.filter(pw => {
    const fromLoc = locations.find(l => l.code === pw.from);
    const toLoc = locations.find(l => l.code === pw.to);
    return fromLoc?.floor === currentFloor && toLoc?.floor === currentFloor;
  });

  const NEARBY_TYPES = [
    { type: 'pharmacy', label: 'Pharmacy', icon: '💊' },
    { type: 'washroom', label: 'Washroom', icon: '🚻' },
    { type: 'laboratory', label: 'Lab', icon: '🔬' },
    { type: 'icu', label: 'ICU', icon: '❤️' },
    { type: 'cafeteria', label: 'Cafeteria', icon: '☕' },
    { type: 'atm', label: 'ATM', icon: '💳' },
    { type: 'elevator', label: 'Elevator', icon: '🛗' },
    { type: 'bloodbank', label: 'Blood Bank', icon: '🩸' },
  ];

  const handleNearbySearch = async (type) => {
    if (!selectedFrom) return;
    setNearbyType(type); setNearbyLoading(true); setNearbyResults([]);
    try {
      const res = await getNearestFacility(selectedFrom, type, wheelchair);
      setNearbyResults(res.data);
    } catch {} finally { setNearbyLoading(false); }
  };

  return (
    <div className="imap page-wrapper">
      {/* Header */}
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">🗺️ Interactive Hospital Map</div>
          <div className="page-header-subtitle">Select locations on the map or use the dropdowns to find your route</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container-wide">
          <div className="imap__layout">
            {/* Control Panel */}
            <div className="imap__controls">
              {/* Floor selector */}
              <div className="imap__section">
                <h4>Floor Selection</h4>
                <div className="imap__floor-tabs">
                  {[1, 2, 3].map(f => (
                    <button key={f} className={`imap__floor-btn${currentFloor === f ? ' imap__floor-btn--active' : ''}`} onClick={() => setCurrentFloor(f)}>
                      <Layers size={14} />
                      <span>Floor {f}</span>
                      <small>{FLOOR_NAMES[f]}</small>
                    </button>
                  ))}
                </div>
              </div>

              {/* From / To selection */}
              <div className="imap__section">
                <h4>Route Planning</h4>
                <div className={`imap__select-hint ${mode === 'from' ? 'imap__select-hint--from' : 'imap__select-hint--to'}`}>
                  {mode === 'from' ? '🟢 Click a location on the map to set START' : '🔴 Click a location on the map to set DESTINATION'}
                </div>

                <div className="form-group">
                  <label className="form-label">🟢 Start Location</label>
                  <select
                    className="form-select"
                    value={selectedFrom || ''}
                    onChange={e => { setSelectedFrom(e.target.value); const l = locations.find(x => x.code === e.target.value); if (l) setCurrentFloor(l.floor); }}
                  >
                    <option value="">— Select start —</option>
                    {locations.map(l => (
                      <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">🔴 Destination</label>
                  <select
                    className="form-select"
                    value={selectedTo || ''}
                    onChange={e => { setSelectedTo(e.target.value); const l = locations.find(x => x.code === e.target.value); if (l) setCurrentFloor(l.floor); }}
                  >
                    <option value="">— Select destination —</option>
                    {locations.map(l => (
                      <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Options */}
              <div className="imap__section">
                <h4>Navigation Options</h4>
                <label className="imap__toggle">
                  <input type="checkbox" checked={wheelchair} onChange={e => setWheelchair(e.target.checked)} />
                  <div className="imap__toggle-track" />
                  <span><Accessibility size={16} /> Wheelchair Mode</span>
                </label>
                {wheelchair && <div className="alert alert-info" style={{ marginTop: 10, fontSize: '0.82rem' }}>♿ Wheelchair mode: stairs excluded, ramps and elevators preferred. Routes shown in green.</div>}
              </div>

              {/* Buttons */}
              <div className="imap__section imap__section--actions">
                <button className="btn btn-primary" onClick={handleFindRoute} disabled={!selectedFrom || !selectedTo || routeLoading}>
                  <Navigation2 size={18} />
                  {routeLoading ? 'Calculating...' : 'Find Route (A*)'}
                </button>
                <button className="btn btn-outline" onClick={handleReset}>
                  <RotateCcw size={16} /> Reset
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              {/* Quick destinations */}
              <div className="imap__section">
                <h4>Quick Destinations</h4>
                <div className="imap__quick-dest">
                  {['F1-EMERGENCY', 'F1-PHARMACY', 'F1-LAB', 'F3-ICU', 'F1-BLOODBANK', 'F1-CAFETERIA'].map(code => {
                    const loc = locations.find(l => l.code === code);
                    return loc ? (
                      <button key={code} className="imap__quick-btn" onClick={() => { setSelectedTo(code); setCurrentFloor(loc.floor); }}>
                        {loc.name}
                      </button>
                    ) : null;
                  })}
                </div>
              </div>

              {/* Nearby Facilities Panel */}
              {selectedFrom && (
                <div className="imap__section imap__nearby-panel">
                  <h4><MapPinIcon size={14} /> Find Nearby</h4>
                  <div className="imap__nearby-types">
                    {NEARBY_TYPES.map(t => (
                      <button key={t.type}
                        className={`imap__nearby-btn${nearbyType === t.type ? ' imap__nearby-btn--active' : ''}`}
                        onClick={() => handleNearbySearch(t.type)}
                      >
                        {t.icon} {t.label}
                      </button>
                    ))}
                  </div>
                  {nearbyLoading && <div style={{fontSize: '0.8rem', color: '#1565c0', marginTop: 8}}>Finding nearest...</div>}
                  {nearbyResults.length > 0 && (
                    <div className="imap__nearby-results">
                      {nearbyResults.slice(0, 3).map((item, i) => (
                        <div key={i} className={`imap__nearby-result${i === 0 ? ' imap__nearby-result--first' : ''}`}>
                          <div style={{fontWeight: 600, fontSize: '0.82rem'}}>{item.facility?.name}</div>
                          <div style={{fontSize: '0.76rem', color: '#607d8b'}}>Floor {item.facility?.floor} · {item.distance}m · ~{item.estimatedTime}min</div>
                          <button className="btn btn-sm btn-primary" style={{marginTop: 4, fontSize: '0.74rem', padding: '3px 10px'}}
                            onClick={() => { setSelectedTo(item.facility?.locationCode); const l = locations.find(x => x.code === item.facility?.locationCode); if (l) setCurrentFloor(l.floor); }}>
                            Navigate
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Map Area */}
            <div className="imap__map-area">
              {loading ? (
                <div className="loading-container">
                  <div className="spinner" />
                  <p>Loading hospital map data...</p>
                </div>
              ) : (
                <>
                  <HospitalMap
                    locations={locations}
                    pathways={floorPws}
                    floor={currentFloor}
                    route={route}
                    onSelect={handleSelect}
                    selectedFrom={selectedFrom}
                    selectedTo={selectedTo}
                    wheelchair={wheelchair}
                  />

                  {/* Route display */}
                  {(route || routeLoading) && (
                    <div style={{ marginTop: 20 }}>
                      <RouteDisplay result={route} wheelchair={wheelchair} loading={routeLoading} />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
