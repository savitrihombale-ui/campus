import React, { useState, useEffect } from 'react';
import { Accessibility, Navigation2, AlertTriangle } from 'lucide-react';
import { findAstarPath } from '../api/navigation';
import { submitPosition } from '../api/positions';
import { useAuth } from '../context/AuthContext';
import { getVisitorSessionId } from '../utils/helpers';
import RouteDisplay from '../components/RouteDisplay';
import HospitalMap from '../components/HospitalMap';
import './WheelchairNav.css';

export default function WheelchairNav() {
  const [locations, setLocations] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [fromCode, setFromCode] = useState('');
  const [toCode, setToCode] = useState('');
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [currentFloor, setCurrentFloor] = useState(1);
  const { user } = useAuth();

  useEffect(() => {
    Promise.all([
      fetch('/api/locations').then(r => r.json()),
      fetch('/api/pathways').then(r => r.json()),
    ]).then(([locs, pws]) => {
      setLocations(locs);
      setPathways(pws.map(pw => ({ ...pw, from: pw.from?.code || pw.from, to: pw.to?.code || pw.to })));
    }).catch(() => {});
  }, []);

  const handleRoute = async () => {
    if (!fromCode || !toCode) return;
    setLoading(true);
    try {
      const res = await findAstarPath({ fromCode, toCode, wheelchair: true });
      setRoute(res.data);
      const toLoc = locations.find(l => l.code === toCode);
      if (toLoc) setCurrentFloor(toLoc.floor);
      if (res.data?.found) {
        submitPosition({
          visitorId: getVisitorSessionId(user),
          locationCode: fromCode,
          fromCode,
          toCode,
          wheelchair: true,
          progress: 20,
          method: 'qr',
        }).catch(() => {});
      }
    } catch { } finally { setLoading(false); }
  };

  const floorLocs = locations.filter(l => l.floor === currentFloor);
  const floorPws = pathways.filter(pw => {
    const a = locations.find(l => l.code === pw.from);
    const b = locations.find(l => l.code === pw.to);
    return a?.floor === currentFloor && b?.floor === currentFloor;
  });

  return (
    <div className="wc-nav page-wrapper">
      <div className="page-header" style={{ background: 'linear-gradient(135deg, #1b5e20, #2e7d32)' }}>
        <div className="container">
          <div className="page-header-title"><Accessibility size={24} /> Wheelchair Navigation</div>
          <div className="page-header-subtitle">Accessible routes — stairs excluded, ramps and elevators preferred</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="alert alert-info" style={{ marginBottom: 24 }}>
            ♿ <strong>Wheelchair Mode Active:</strong> This route avoids all stairs and non-accessible paths. Only ramps and elevators are used for floor changes. Routes are shown in green.
          </div>

          <div className="wc-layout">
            <div className="wc-controls card" style={{ padding: 24 }}>
              <h3 style={{ marginBottom: 16 }}>Accessible Route Planner</h3>

              <div className="form-group">
                <label className="form-label">🟢 Start Location</label>
                <select className="form-select" value={fromCode} onChange={e => setFromCode(e.target.value)}>
                  <option value="">— Select start —</option>
                  {locations.filter(l => l.accessible).map(l => (
                    <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">🔴 Destination</label>
                <select className="form-select" value={toCode} onChange={e => setToCode(e.target.value)}>
                  <option value="">— Select destination —</option>
                  {locations.filter(l => l.accessible).map(l => (
                    <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                  ))}
                </select>
              </div>

              <button className="btn btn-success" style={{ width: '100%', justifyContent: 'center' }} onClick={handleRoute} disabled={!fromCode || !toCode || loading}>
                <Navigation2 size={18} /> {loading ? 'Finding Accessible Route...' : 'Find Wheelchair Route'}
              </button>

              <div className="wc-legend">
                <div className="wc-legend-item"><span style={{ background: '#2e7d32' }} /> Accessible Route</div>
                <div className="wc-legend-item"><span style={{ background: '#a5d6a7' }} /> Accessible Path</div>
                <div className="wc-legend-item"><span style={{ background: '#bdbdbd' }} /> Stairs (avoided)</div>
              </div>

              {route && !route.found && (
                <div className="alert alert-warning" style={{ marginTop: 16 }}>
                  <AlertTriangle size={18} />
                  No fully accessible route found between these locations. Some areas may require stairs.
                </div>
              )}
            </div>

            <div>
              <div style={{ marginBottom: 16 }}>
                {[1,2,3].map(f => (
                  <button key={f} className={`btn btn-sm${currentFloor === f ? ' btn-primary' : ' btn-outline'}`} style={{ marginRight: 8 }} onClick={() => setCurrentFloor(f)}>
                    Floor {f}
                  </button>
                ))}
              </div>
              <HospitalMap
                locations={locations}
                pathways={floorPws}
                floor={currentFloor}
                route={route}
                selectedFrom={fromCode}
                selectedTo={toCode}
                wheelchair={true}
              />
              {route && (
                <div style={{ marginTop: 16 }}>
                  <RouteDisplay result={route} wheelchair={true} loading={loading} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
