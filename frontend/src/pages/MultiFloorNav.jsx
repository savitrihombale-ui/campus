import React, { useState, useEffect } from 'react';
import { Layers, Navigation2 } from 'lucide-react';
import { findAstarPath } from '../api/navigation';
import RouteDisplay from '../components/RouteDisplay';
import FloorMap from '../components/FloorMap';
import AStarMap from '../components/AStarMap';
import './MultiFloorNav.css';

const FLOOR_NAMES = { 1: 'Ground Floor', 2: 'First Floor', 3: 'Second Floor' };

export default function MultiFloorNav() {
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [fromCode, setFromCode] = useState('');
  const [toCode, setToCode] = useState('');
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewFloor, setPreviewFloor] = useState(1);

  useEffect(() => {
    fetch('/api/locations').then(r => r.json()).then(setLocations).catch(() => {});
  }, []);

  const floorOf = (code) => locations.find(l => l.code === code)?.floor;

  const handleRoute = async () => {
    if (!fromCode || !toCode) { setError('Please select both locations.'); return; }
    setError(''); setLoading(true);
    try {
      const res = await findAstarPath({ fromCode, toCode, wheelchair: false });
      setRoute(res.data);
    } catch { setError('Route calculation failed.'); } finally { setLoading(false); }
  };

  const floorSegments = () => {
    if (!route?.pathDetails) return [];
    const segments = [];
    let currentFloor = null;
    let segLocs = [];
    for (const loc of route.pathDetails) {
      if (loc.floor !== currentFloor) {
        if (segLocs.length) segments.push({ floor: currentFloor, locations: segLocs });
        currentFloor = loc.floor;
        segLocs = [loc];
      } else { segLocs.push(loc); }
    }
    if (segLocs.length) segments.push({ floor: currentFloor, locations: segLocs });
    return segments;
  };

  return (
    <div className="mf-nav page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title"><Layers size={24} /> Multi-Floor Navigation</div>
          <div className="page-header-subtitle">Navigate seamlessly between floors using elevators and stairs</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="mf-layout">
            <div className="mf-controls card" style={{ padding: 24 }}>
              <h3 style={{ marginBottom: 16 }}>Plan Multi-Floor Route</h3>

              <div className="form-group">
                <label className="form-label">🟢 Start Location</label>
                <select className="form-select" value={fromCode} onChange={e => setFromCode(e.target.value)}>
                  <option value="">— Select start —</option>
                  {[1,2,3].map(f => (
                    <optgroup key={f} label={`Floor ${f} — ${FLOOR_NAMES[f]}`}>
                      {locations.filter(l => l.floor === f && l.type !== 'corridor').map(l => (
                        <option key={l.code} value={l.code}>{l.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">🔴 Destination</label>
                <select className="form-select" value={toCode} onChange={e => setToCode(e.target.value)}>
                  <option value="">— Select destination —</option>
                  {[1,2,3].map(f => (
                    <optgroup key={f} label={`Floor ${f} — ${FLOOR_NAMES[f]}`}>
                      {locations.filter(l => l.floor === f && l.type !== 'corridor').map(l => (
                        <option key={l.code} value={l.code}>{l.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {fromCode && toCode && floorOf(fromCode) !== floorOf(toCode) && (
                <div className="alert alert-info mf-floor-alert">
                  🛗 Cross-floor route detected! From Floor {floorOf(fromCode)} to Floor {floorOf(toCode)}.
                  Elevator connections will be used.
                </div>
              )}

              {error && <div className="alert alert-error">{error}</div>}

              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleRoute} disabled={loading}>
                <Navigation2 size={18} /> {loading ? 'Calculating...' : 'Find Multi-Floor Route'}
              </button>
            </div>

            <div>
              {/* Floor segments display */}
              {route && floorSegments().length > 1 && (
                <div className="mf-segments">
                  <h4>Floor Breakdown</h4>
                  {floorSegments().map((seg, i) => (
                    <div key={i} className="mf-segment">
                      <div className="mf-segment__header">
                        <Layers size={16} />
                        Floor {seg.floor} — {FLOOR_NAMES[seg.floor]}
                      </div>
                      <div className="mf-segment__stops">
                        {seg.locations.map((l, j) => (
                          <span key={j} className="mf-segment__stop">{l.name || l.code}</span>
                        ))}
                      </div>
                      {i < floorSegments().length - 1 && (
                        <div className="mf-segment__transition">
                          🛗 Take elevator to Floor {floorSegments()[i+1].floor}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <RouteDisplay result={route} loading={loading} />

              {/* Per-floor route preview map */}
              {route?.found && (
                <div className="mf-map-preview">
                  <div className="mf-map-preview__header">
                    <h4>Route Preview by Floor</h4>
                    <FloorMap current={previewFloor} onChange={setPreviewFloor} />
                  </div>
                  <AStarMap
                    locations={locations}
                    route={route}
                    floor={previewFloor}
                    height={280}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
