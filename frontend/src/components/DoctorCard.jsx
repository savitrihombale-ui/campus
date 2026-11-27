import React from 'react';
import { Star, MapPin, Clock, User } from 'lucide-react';
import './DoctorCard.css';

export default function DoctorCard({ doctor, onBook, onNavigate }) {
  const stars = Math.round(doctor.rating || 4);
  return (
    <div className="doctor-card">
      <div className="doctor-card__header">
        <div className="doctor-card__avatar">
          {doctor.photo ? (
            <img src={doctor.photo} alt={doctor.name} />
          ) : (
            <div className="doctor-card__avatar-fallback">
              {doctor.name?.charAt(0) || 'D'}
            </div>
          )}
          <span className={`doctor-card__status ${doctor.available ? 'doctor-card__status--available' : 'doctor-card__status--unavailable'}`}>
            {doctor.available ? 'Available' : 'Unavailable'}
          </span>
        </div>
        <div className="doctor-card__info">
          <h3 className="doctor-card__name">{doctor.name}</h3>
          <p className="doctor-card__spec">{doctor.specialization}</p>
          <div className="doctor-card__stars">
            {Array.from({ length: 5 }, (_, i) => (
              <Star key={i} size={12} fill={i < stars ? '#f9a825' : 'none'} stroke={i < stars ? '#f9a825' : '#ccc'} />
            ))}
            <span>{doctor.rating?.toFixed(1)}</span>
          </div>
        </div>
      </div>

      <div className="doctor-card__details">
        <div className="doctor-card__detail">
          <MapPin size={14} />
          <span>Floor {doctor.floor} — Room {doctor.roomNumber}</span>
        </div>
        <div className="doctor-card__detail">
          <User size={14} />
          <span>{doctor.department}</span>
        </div>
        <div className="doctor-card__detail">
          <Clock size={14} />
          <span>{doctor.experience} years experience</span>
        </div>
      </div>

      {doctor.bio && <p className="doctor-card__bio">{doctor.bio}</p>}

      <div className="doctor-card__actions">
        <button className="btn btn-sm btn-primary" onClick={() => onBook && onBook(doctor)}>
          📅 Book Appointment
        </button>
        <button className="btn btn-sm btn-outline" onClick={() => onNavigate && onNavigate(doctor)}>
          🗺️ Navigate
        </button>
      </div>
    </div>
  );
}
