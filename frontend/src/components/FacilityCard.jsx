import React from 'react';
import { MapPin, Clock, Phone, Navigation2 } from 'lucide-react';
import './FacilityCard.css';

const FACILITY_ICONS = {
  pharmacy: '💊', washroom: '🚻', laboratory: '🔬', icu: '❤️',
  cafeteria: '☕', atm: '💳', elevator: '🛗', bloodbank: '🩸',
  emergency: '🚨', 'first-aid': '🩹',
};

export default function FacilityCard({ facility, distance, estimatedTime, onNavigate }) {
  return (
    <div className="facility-card">
      <div className="facility-card__header">
        <span className="facility-card__icon">{FACILITY_ICONS[facility.type] || '📍'}</span>
        <div>
          <h4 className="facility-card__name">{facility.name}</h4>
          <span className="facility-card__type badge badge-blue">{facility.type}</span>
        </div>
      </div>

      <div className="facility-card__details">
        <div className="facility-card__detail"><MapPin size={14} /> Floor {facility.floor}</div>
        {distance != null && <div className="facility-card__detail">📏 {distance}m away</div>}
        {estimatedTime != null && <div className="facility-card__detail"><Clock size={14} /> ~{estimatedTime} min</div>}
        {facility.operatingHours && <div className="facility-card__detail">🕐 {facility.operatingHours}</div>}
        {facility.contact && <div className="facility-card__detail"><Phone size={14} /> {facility.contact}</div>}
      </div>

      {facility.description && (
        <p className="facility-card__desc">{facility.description}</p>
      )}

      {onNavigate && (
        <button className="btn btn-sm btn-primary" onClick={() => onNavigate(facility)}>
          <Navigation2 size={14} /> Navigate
        </button>
      )}
    </div>
  );
}
