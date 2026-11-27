import React from 'react';
import { Navigation, Clock, Ruler, ChevronRight } from 'lucide-react';
import './RouteDisplay.css';

export default function RouteDisplay({ result, wheelchair, loading }) {
  if (loading) return (
    <div className="route-display route-display--loading">
      <div className="spinner" />
      <p>Calculating optimal route...</p>
    </div>
  );

  if (!result) return null;

  if (!result.found) return (
    <div className="route-display route-display--error">
      <span className="route-display__icon">🚫</span>
      <div>
        <strong>No path found</strong>
        <p>Some corridors may be blocked or inaccessible{wheelchair ? ' for wheelchair mode' : ''}.</p>
      </div>
    </div>
  );

  return (
    <div className="route-display">
      {/* Summary */}
      <div className="route-display__summary">
        <div className="route-display__stat">
          <Ruler size={18} className="route-display__stat-icon" />
          <div>
            <span className="route-display__stat-val">{result.totalDistance}m</span>
            <span className="route-display__stat-label">Distance</span>
          </div>
        </div>
        <div className="route-display__stat">
          <Clock size={18} className="route-display__stat-icon" />
          <div>
            <span className="route-display__stat-val">{result.estimatedTime} min</span>
            <span className="route-display__stat-label">Est. Time</span>
          </div>
        </div>
        <div className="route-display__stat">
          <Navigation size={18} className="route-display__stat-icon" />
          <div>
            <span className="route-display__stat-val">{result.path?.length || 0}</span>
            <span className="route-display__stat-label">Waypoints</span>
          </div>
        </div>
        {wheelchair && (
          <div className="route-display__badge route-display__badge--accessible">
            ♿ Accessible Route
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="route-display__instructions">
        <h4>Turn-by-Turn Directions</h4>
        <ol>
          {result.instructions?.map((step, i) => (
            <li key={i} className={`route-display__step${i === 0 ? ' route-display__step--start' : ''}${i === result.instructions.length - 1 ? ' route-display__step--end' : ''}`}>
              <div className="route-display__step-num">{i + 1}</div>
              <div className="route-display__step-text">{step}</div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
