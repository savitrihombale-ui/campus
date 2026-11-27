import React, { useState, useEffect } from 'react';
import { MapPin, Clock, Ruler, Navigation2 } from 'lucide-react';
import { getHistory } from '../api/navigation';
import { useNavigation } from '../context/NavigationContext';
import { useNavigate } from 'react-router-dom';
import './RouteHistory.css';

export default function RouteHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const { setSelectedFrom, setSelectedTo } = useNavigation();
  const navigate = useNavigate();

  useEffect(() => {
    getHistory().then(r => setHistory(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const repeatRoute = (item) => {
    setSelectedFrom(item.fromCode);
    setSelectedTo(item.toCode);
    navigate('/map');
  };

  return (
    <div className="history-page page-wrapper">
      <div className="page-header">
        <div className="container">
          <div className="page-header-title">🗺️ Route History</div>
          <div className="page-header-subtitle">Your past navigations</div>
        </div>
      </div>
      <div className="page-content">
        <div className="container">
          {loading && <div className="loading-container"><div className="spinner" /></div>}
          {!loading && history.length === 0 && <div className="alert alert-info">No navigation history yet. <a href="/map">Start navigating</a>!</div>}
          <div className="history-list">
            {history.map(item => (
              <div key={item._id} className="history-card">
                <div className="history-card__route">
                  <div className="history-card__point">
                    <span className="history-card__dot history-card__dot--start" />
                    <div>
                      <small>From</small>
                      <strong>{item.fromName || item.fromCode}</strong>
                    </div>
                  </div>
                  <div className="history-card__line" />
                  <div className="history-card__point">
                    <span className="history-card__dot history-card__dot--end" />
                    <div>
                      <small>To</small>
                      <strong>{item.toName || item.toCode}</strong>
                    </div>
                  </div>
                </div>
                <div className="history-card__meta">
                  <span><Ruler size={13} /> {item.distance}m</span>
                  <span><Clock size={13} /> {item.duration} min</span>
                  <span><MapPin size={13} /> {new Date(item.createdAt).toLocaleDateString()}</span>
                  {item.wheelchair && <span>♿ Accessible</span>}
                </div>
                <button className="btn btn-sm btn-outline" onClick={() => repeatRoute(item)}>
                  <Navigation2 size={13} /> Repeat Route
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
