import React from 'react';
import { Layers } from 'lucide-react';
import './FloorMap.css';

const FLOOR_LABELS = {
  1: { name: 'Ground Floor', desc: 'Emergency, Reception, Pharmacy, Lab', color: '#1565c0' },
  2: { name: 'First Floor', desc: 'Cardiology, Neurology, General Medicine', color: '#0288d1' },
  3: { name: 'Second Floor', desc: 'Surgery, ICU, Operation Theaters', color: '#6a1b9a' },
};

/**
 * Floor selector component
 * Props:
 *  - current: number (current floor)
 *  - onChange: (floor: number) => void
 *  - floors: number[] (default [1,2,3])
 *  - vertical: bool (default false — horizontal layout)
 */
export default function FloorMap({ current, onChange, floors = [1, 2, 3], vertical = false }) {
  return (
    <div className={`floor-map ${vertical ? 'floor-map--vertical' : ''}`}>
      {floors.map(f => {
        const info = FLOOR_LABELS[f] || { name: `Floor ${f}`, desc: '', color: '#1565c0' };
        const isActive = current === f;
        return (
          <button
            key={f}
            className={`floor-map__btn${isActive ? ' floor-map__btn--active' : ''}`}
            style={{ '--fcolor': info.color }}
            onClick={() => onChange(f)}
          >
            <div className="floor-map__btn-icon">
              <Layers size={16} />
              <span className="floor-map__btn-num">{f}</span>
            </div>
            <div className="floor-map__btn-info">
              <strong>{info.name}</strong>
              <small>{info.desc}</small>
            </div>
          </button>
        );
      })}
    </div>
  );
}
