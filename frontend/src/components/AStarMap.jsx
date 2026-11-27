import React, { useMemo } from 'react';
import { getLocationColor, getLocationIcon } from '../utils/helpers';
import './AStarMap.css';

/**
 * Compact read-only route preview map
 * Used in Emergency, Wheelchair, and other pages for quick inline display
 * Props:
 *  - locations: all locations array
 *  - route: { path: [codes] }
 *  - floor: number
 *  - wheelchair: bool
 *  - height: number (SVG height, default 300)
 */
export default function AStarMap({ locations, route, floor, wheelchair, height = 300 }) {
  const floorLocs = useMemo(() => locations.filter(l => l.floor === (floor || 1)), [locations, floor]);

  const routeCodes = useMemo(() => new Set(route?.path || []), [route]);

  const routeNodes = useMemo(() => {
    if (!route?.path?.length) return [];
    return route.path
      .map(code => locations.find(l => l.code === code))
      .filter(l => l && l.floor === (floor || 1));
  }, [route, locations, floor]);

  const routeSegments = useMemo(() => {
    if (routeNodes.length < 2) return [];
    return Array.from({ length: routeNodes.length - 1 }, (_, i) => ({
      x1: routeNodes[i].x, y1: routeNodes[i].y,
      x2: routeNodes[i + 1].x, y2: routeNodes[i + 1].y,
    }));
  }, [routeNodes]);

  if (!floorLocs.length) return null;

  return (
    <div className="astar-map">
      <svg viewBox="0 0 800 550" className="astar-map__svg" style={{ height }}>
        <defs>
          <linearGradient id="amBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4f9ff" /><stop offset="100%" stopColor="#e3f2fd" />
          </linearGradient>
        </defs>
        <rect x="10" y="10" width="780" height="530" rx="12" fill="url(#amBg)" stroke="#bbdefb" strokeWidth="1.5" />

        {/* Route path */}
        {routeSegments.map((seg, i) => (
          <line key={i} x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
            stroke={wheelchair ? '#2e7d32' : '#1565c0'} strokeWidth="4"
            strokeLinecap="round" strokeDasharray="10"
            className="astar-map__path" opacity="0.85"
          />
        ))}

        {/* Rooms */}
        {floorLocs.map(loc => {
          const colors = getLocationColor(loc.type);
          const isStart = route?.path?.[0] === loc.code;
          const isDest = route?.path?.[route.path.length - 1] === loc.code;
          const onRoute = routeCodes.has(loc.code);
          const w = loc.type === 'corridor' ? 18 : 80;
          const h = loc.type === 'corridor' ? 18 : 48;

          return (
            <g key={loc.code} transform={`translate(${loc.x - w / 2}, ${loc.y - h / 2})`}>
              <rect width={w} height={h} rx={loc.type === 'corridor' ? 9 : 8}
                fill={isStart ? '#e8f5e9' : isDest ? '#ffebee' : colors.fill}
                stroke={isStart ? '#2e7d32' : isDest ? '#d32f2f' : onRoute ? '#1565c0' : colors.stroke}
                strokeWidth={isStart || isDest ? 2.5 : onRoute ? 2 : 1.2}
                opacity={0.95}
              />
              {loc.type !== 'corridor' && (
                <>
                  <text x={w / 2} y={h / 2 - 4} textAnchor="middle" fontSize="13">{getLocationIcon(loc.type)}</text>
                  <text x={w / 2} y={h / 2 + 10} textAnchor="middle" fontSize={loc.name.length > 12 ? 7 : 8}
                    fontWeight="600" fill={colors.text}>
                    {loc.name.length > 14 ? loc.name.substring(0, 13) + '…' : loc.name}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
