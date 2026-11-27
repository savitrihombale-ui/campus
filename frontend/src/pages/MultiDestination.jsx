import React, { useState, useEffect } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Route, MapPin } from 'lucide-react';
import { findMultiPath } from '../api/navigation';
import RouteDisplay from '../components/RouteDisplay';
import './MultiDestination.css';

export default function MultiDestination() {
  const [locations, setLocations] = useState([]);
  const [stops, setStops] = useState([]); // array of codes
  const [newStop, setNewStop] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/locations').then(r => r.json()).then(locs => {
      setLocations(locs);
      // Default demo journey: Registration → Lab → Pharmacy
      setStops(['F1-ENTRANCE', 'F1-REGISTRATION', 'F1-LAB', 'F1-PHARMACY']);
    }).catch(() => {});
  }, []);

  const addStop = () => {
    if (!newStop || stops.includes(newStop) || stops.length >= 8) return;
    setStops([...stops, newStop]);
    setNewStop('');
  };

  const removeStop = (idx) => setStops(stops.filter((_, i) => i !== idx));
  const moveUp = (idx) => {
    if (idx === 0) return;
    const next = [...stops];
    [next[idx-1], next[idx]] = [next[idx], next[idx-1]];
    setStops(next);
  };
  const moveDown = (idx) => {
    if (idx === stops.length - 1) return;
    const next = [...stops];
    [next[idx+1], next[idx]] = [next[idx], next[idx+1]];
    setStops(next);
  };

  const handleCalculate = async () => {
    if (stops.length < 2) { setError('Add at least 2 stops.'); return; }
    setError(''); setLoading(true);
    try {
      const res = await findMultiPath({ destinations: stops, wheelchair: false });
      setResult(res.data);
    } catch { setError('Failed to calculate multi-destination route.'); } finally { setLoading(false); }
  };

  const nameOf = (code) => locations.find(l => l.code === code)?.name || code;
  const floorOf = (code) => locations.find(l => l.code === code)?.floor || '?';

  return (
    <div className="md-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">🗺️ Multi-Destination Planner</div>
          <div className="page-header-subtitle">Plan your visit: Registration → Laboratory → Pharmacy — in one journey</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          <div className="md-layout">
            {/* Stops list */}
            <div className="md-panel card" style={{ padding: 24 }}>
              <h3 style={{ marginBottom: 16 }}>Journey Stops</h3>

              <div className="md-stops">
                {stops.map((code, i) => (
                  <div key={i} className="md-stop">
                    <div className="md-stop__num" title={i === 0 ? 'Start' : i === stops.length - 1 ? 'Final stop' : 'Intermediate stop'}>
                      {i === 0 ? '🟢' : i === stops.length - 1 ? '🏁' : '📍'}
                    </div>
                    <div className="md-stop__info">
                      <div className="md-stop__name">{nameOf(code)}</div>
                      <div className="md-stop__floor">Floor {floorOf(code)}</div>
                    </div>
                    <div className="md-stop__actions">
                      <button disabled={i === 0} onClick={() => moveUp(i)}><ArrowUp size={14} /></button>
                      <button disabled={i === stops.length - 1} onClick={() => moveDown(i)}><ArrowDown size={14} /></button>
                      {i > 0 && i < stops.length - 1 && <button className="md-stop__remove" onClick={() => removeStop(i)}><Trash2 size={14} /></button>}
                    </div>
                  </div>
                ))}
              </div>

              <div className="md-add">
                <select className="form-select" value={newStop} onChange={e => setNewStop(e.target.value)}>
                  <option value="">— Add destination —</option>
                  {locations.filter(l => l.type !== 'corridor' && !stops.includes(l.code)).map(l => (
                    <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>
                  ))}
                </select>
                <button className="btn btn-primary btn-sm" onClick={addStop} disabled={!newStop || stops.length >= 8}>
                  <Plus size={16} /> Add
                </button>
              </div>

              <p className="md-hint">Maximum 8 destinations. Reorder using arrows. First stop = start, last = final.</p>

              {error && <div className="alert alert-error">{error}</div>}

              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleCalculate} disabled={loading || stops.length < 2}>
                <Route size={18} /> {loading ? 'Calculating...' : 'Calculate Complete Journey'}
              </button>
            </div>

            {/* Results */}
            <div>
              {result && (
                <>
                  <div className="md-summary">
                    <div className="md-summary__stat">
                      <MapPin size={18} />
                      <div>
                        <span>{result.totalDistance}m</span>
                        <small>Total Distance</small>
                      </div>
                    </div>
                    <div className="md-summary__stat">
                      ⏱️
                      <div>
                        <span>{result.totalTime} min</span>
                        <small>Total Time</small>
                      </div>
                    </div>
                    <div className="md-summary__stat">
                      🛤️
                      <div>
                        <span>{result.segments?.length || 0}</span>
                        <small>Legs</small>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {result.segments?.map((seg, i) => {
                      const segResult = { ...seg };
                      return (
                        <div key={i}>
                          <h4 className="md-leg-title">
                            Leg {i + 1}: {nameOf(seg.from)} → {nameOf(seg.to)}
                          </h4>
                          <RouteDisplay result={segResult} />
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {!result && !loading && (
                <div className="md-empty card" style={{ padding: 40, textAlign: 'center', color: '#90a4ae' }}>
                  <Route size={48} style={{ margin: '0 auto 12px' }} />
                  <p>Add your destinations and calculate the complete journey.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
