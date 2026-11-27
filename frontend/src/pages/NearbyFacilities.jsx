import React, { useState, useEffect } from 'react';
import { MapPin, Clock, Navigation2, Phone } from 'lucide-react';
import { getNearestFacility } from '../api/facilities';
import { getLocations } from '../api/locations';
import { useNavigation } from '../context/NavigationContext';
import { useNavigate } from 'react-router-dom';
import FacilityCard from '../components/FacilityCard';
import './NearbyFacilities.css';

const FACILITY_TYPES = [
  { type: 'pharmacy', label: 'Pharmacy', icon: '💊', color: '#00695c' },
  { type: 'washroom', label: 'Washroom', icon: '🚻', color: '#546e7a' },
  { type: 'laboratory', label: 'Laboratory', icon: '🔬', color: '#1565c0' },
  { type: 'icu', label: 'ICU', icon: '❤️', color: '#d32f2f' },
  { type: 'cafeteria', label: 'Cafeteria', icon: '☕', color: '#e65100' },
  { type: 'atm', label: 'ATM', icon: '💳', color: '#1b5e20' },
  { type: 'elevator', label: 'Elevator', icon: '🛗', color: '#0288d1' },
  { type: 'bloodbank', label: 'Blood Bank', icon: '🩸', color: '#ad1457' },
];

export default function NearbyFacilities() {
  const [locations, setLocations] = useState([]);
  const [fromCode, setFromCode] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [wheelchair, setWheelchair] = useState(false);
  const { setSelectedFrom, setSelectedTo, setCurrentFloor } = useNavigation();
  const navigate = useNavigate();

  useEffect(() => {
    getLocations().then(r => setLocations(r.data)).catch(() => {});
  }, []);

  const handleSearch = async (type) => {
    if (!fromCode) return;
    setSelectedType(type);
    setLoading(true); setResults([]);
    try {
      const res = await getNearestFacility(fromCode, type, wheelchair);
      setResults(res.data);
    } catch { } finally { setLoading(false); }
  };

  const handleNavigate = (item) => {
    setSelectedFrom(fromCode);
    setSelectedTo(item.facility.locationCode);
    const loc = locations.find(l => l.code === item.facility.locationCode);
    if (loc) setCurrentFloor(loc.floor);
    navigate('/map');
  };

  return (
    <div className="nearby-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">📍 Nearby Facilities</div>
          <div className="page-header-subtitle">Find the nearest hospital facility from your current location</div>
        </div>
      </div>

      <div className="page-content">
        <div className="container">
          {/* From selector */}
          <div className="nearby-from">
            <label className="form-label">📍 Your Current Location</label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <select className="form-select" style={{ flex: 1 }} value={fromCode} onChange={e => setFromCode(e.target.value)}>
                <option value="">— Select your current location —</option>
                {locations.map(l => <option key={l.code} value={l.code}>{l.name} (F{l.floor})</option>)}
              </select>
              <label className="imap__toggle">
                <input type="checkbox" checked={wheelchair} onChange={e => setWheelchair(e.target.checked)} />
                <div className="imap__toggle-track" />
                <span>♿ Wheelchair</span>
              </label>
            </div>
          </div>

          {/* Facility type buttons */}
          <div className="nearby-types">
            {FACILITY_TYPES.map(t => (
              <button
                key={t.type}
                className={`nearby-type-btn${selectedType === t.type ? ' nearby-type-btn--active' : ''}`}
                style={{ '--nc': t.color }}
                onClick={() => handleSearch(t.type)}
                disabled={!fromCode}
              >
                <span className="nearby-type-icon">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {!fromCode && <div className="alert alert-info">Please select your current location to find nearby facilities.</div>}

          {loading && <div className="loading-container"><div className="spinner" /><p>Finding nearest facilities...</p></div>}

          {results.length > 0 && (
            <div className="nearby-results">
              <h3 className="nearby-results__title">
                {FACILITY_TYPES.find(t => t.type === selectedType)?.icon} Nearest {FACILITY_TYPES.find(t => t.type === selectedType)?.label} ({results.length} found)
              </h3>
              <div className="nearby-cards">
                {results.map((item, i) => (
                  <div key={i} className={`nearby-card${i === 0 ? ' nearby-card--nearest' : ''}`}>
                    {i === 0 && <div className="nearby-card__badge">Nearest</div>}
                    <div className="nearby-card__header">
                      <span className="nearby-card__icon">{FACILITY_TYPES.find(t => t.type === selectedType)?.icon}</span>
                      <div>
                        <h4>{item.facility.name}</h4>
                        <p>Floor {item.facility.floor}</p>
                      </div>
                    </div>
                    <div className="nearby-card__details">
                      <div><MapPin size={14} /> {item.distance}m away</div>
                      <div><Clock size={14} /> ~{item.estimatedTime} min walk</div>
                      {item.facility.contact && <div><Phone size={14} /> {item.facility.contact}</div>}
                      <div>🕐 {item.facility.operatingHours}</div>
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => handleNavigate(item)}>
                      <Navigation2 size={14} /> Navigate
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedType && !loading && results.length === 0 && fromCode && (
            <div className="alert alert-warning">No accessible {selectedType} found from this location.</div>
          )}
        </div>
      </div>
    </div>
  );
}
