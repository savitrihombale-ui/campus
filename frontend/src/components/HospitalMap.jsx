import React, { useState, useMemo } from 'react';
import { ZoomIn, ZoomOut, Maximize, Layers } from 'lucide-react';
import { getLocationColor, getLocationIcon } from '../utils/helpers';
import './HospitalMap.css';

/**
 * Interactive SVG Hospital Floor Map
 * props:
 * - locations: array of location objects (filtered by floor)
 * - pathways: array of pathway objects (from/to codes)
 * - floor: current floor number
 * - route: { path: [codes], color }
 * - onSelect: (location) => void
 * - selectedFrom, selectedTo: codes
 * - wheelchair: bool
 */
export default function HospitalMap({ locations, pathways, floor, route, onSelect, selectedFrom, selectedTo, wheelchair }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(null);

  const floorLocations = useMemo(
    () => locations.filter(l => l.floor === floor),
    [locations, floor]
  );

  const floorPathways = useMemo(() => {
    const floorCodes = new Set(floorLocations.map(l => l.code));
    return pathways.filter(p => floorCodes.has(p.from) && floorCodes.has(p.to));
  }, [pathways, floorLocations]);

  const routeNodes = useMemo(() => {
    if (!route?.path) return [];
    return route.path
      .map(code => locations.find(l => l.code === code))
      .filter(l => l && l.floor === floor);
  }, [route, locations, floor]);

  const routeSegments = useMemo(() => {
    if (routeNodes.length < 2) return [];
    const segments = [];
    for (let i = 0; i < routeNodes.length - 1; i++) {
      segments.push({ x1: routeNodes[i].x, y1: routeNodes[i].y, x2: routeNodes[i+1].x, y2: routeNodes[i+1].y });
    }
    return segments;
  }, [routeNodes]);

  const isOnRoute = (code) => route?.path?.includes(code);

  return (
    <div className="hmap">
      {/* Toolbar */}
      <div className="hmap__toolbar">
        <div className="hmap__floor-info">
          <Layers size={16} />
          <span>Floor {floor}</span>
        </div>
        <div className="hmap__zoom">
          <button onClick={() => setZoom(z => Math.max(0.5, z - 0.2))} title="Zoom out"><ZoomOut size={16} /></button>
          <span className="hmap__zoom-level">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom(z => Math.min(3, z + 0.2))} title="Zoom in"><ZoomIn size={16} /></button>
          <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} title="Reset"><Maximize size={16} /></button>
        </div>
      </div>

      {/* Map Container */}
      <div className="hmap__viewport">
        <svg
          viewBox="0 0 800 550"
          className="hmap__svg"
          style={{ transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)` }}
        >
          <defs>
            <linearGradient id="floorBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f4f9ff" />
              <stop offset="100%" stopColor="#e3f2fd" />
            </linearGradient>
            <filter id="roomShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.15" />
            </filter>
          </defs>

          {/* Background */}
          <rect x="30" y="30" width="740" height="490" rx="16" fill="url(#floorBg)" stroke="#bbdefb" strokeWidth="2" />

          {/* Grid pattern */}
          {Array.from({ length: 15 }, (_, i) => (
            <line key={`v${i}`} x1={30 + i * 52.8} y1="30" x2={30 + i * 52.8} y2="520" stroke="#e3f2fd" strokeWidth="0.5" />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <line key={`h${i}`} x1="30" y1={30 + i * 54.4} x2="770" y2={30 + i * 54.4} stroke="#e3f2fd" strokeWidth="0.5" />
          ))}

          {/* Corridors (pathways) */}
          {floorPathways.map((pw, idx) => {
            const a = floorLocations.find(l => l.code === pw.from);
            const b = floorLocations.find(l => l.code === pw.to);
            if (!a || !b) return null;
            const blockedStyle = pw.blocked
              ? { stroke: '#d32f2f', strokeWidth: 3, strokeDasharray: '8,6', opacity: 0.7 }
              : { stroke: wheelchair && !pw.accessible ? '#bdbdbd' : '#90caf9', strokeWidth: wheelchair ? 2 : 3, opacity: wheelchair && !pw.accessible ? 0.3 : 0.8 };
            return (
              <line key={idx} x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...blockedStyle} strokeLinecap="round" />
            );
          })}

          {/* Route highlight */}
          {routeSegments.map((seg, i) => (
            <line key={`route${i}`} x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
              stroke={wheelchair ? '#2e7d32' : '#1565c0'} strokeWidth="5" strokeLinecap="round"
              className="hmap__route-line" opacity="0.9" />
          ))}

          {/* Rooms */}
          {floorLocations.map(loc => {
            const colors = getLocationColor(loc.type);
            const isStart = loc.code === selectedFrom;
            const isDest = loc.code === selectedTo;
            const onRoute = isOnRoute(loc.code);
            const isHovered = hovered === loc.code;

            const w = loc.type === 'corridor' ? 24 : 90;
            const h = loc.type === 'corridor' ? 24 : 55;

            return (
              <g
                key={loc.code}
                className="hmap__room"
                transform={`translate(${loc.x - w/2}, ${loc.y - h/2})`}
                onClick={() => onSelect && onSelect(loc)}
                onMouseEnter={() => setHovered(loc.code)}
                onMouseLeave={() => setHovered(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  width={w}
                  height={h}
                  rx={loc.type === 'corridor' ? 12 : 10}
                  fill={colors.fill}
                  stroke={isStart ? '#2e7d32' : isDest ? '#d32f2f' : onRoute ? '#1565c0' : colors.stroke}
                  strokeWidth={isStart || isDest ? 3.5 : onRoute ? 3 : 1.5}
                  filter="url(#roomShadow)"
                  opacity={isHovered ? 1 : 0.95}
                  style={{ transition: 'all 0.2s ease' }}
                />
                {loc.type !== 'corridor' && (
                  <>
                    <text x={w/2} y={20} textAnchor="middle" fontSize="14">
                      {getLocationIcon(loc.type)}
                    </text>
                    <text
                      x={w/2} y={38} textAnchor="middle"
                      fontSize={loc.name.length > 12 ? 8 : 9}
                      fontWeight="600"
                      fill={colors.text}
                    >
                      {loc.name.length > 16 ? loc.name.substring(0, 15) + '…' : loc.name}
                    </text>
                    <text x={w/2} y={50} textAnchor="middle" fontSize="7" fill={colors.text} opacity="0.7">
                      {loc.code}
                    </text>
                  </>
                )}
                {loc.type === 'corridor' && (
                  <text x={w/2} y={h/2 + 4} textAnchor="middle" fontSize="12">🚶</text>
                )}

                {/* Start/Destination markers */}
                {isStart && (
                  <circle cx={w/2} cy={h/2} r="6" fill="#2e7d32" stroke="white" strokeWidth="2" className="hmap__marker hmap__marker--start" />
                )}
                {isDest && (
                  <circle cx={w/2} cy={h/2} r="6" fill="#d32f2f" stroke="white" strokeWidth="2" className="hmap__marker hmap__marker--dest" />
                )}
              </g>
            );
          })}

          {/* Compass */}
          <g transform="translate(740, 60)" opacity="0.6">
            <circle r="18" fill="white" stroke="#90caf9" strokeWidth="1.5" />
            <path d="M0,-12 L4,4 L0,1 L-4,4 Z" fill="#d32f2f" />
            <text y="30" textAnchor="middle" fontSize="9" fill="#546e7a" fontWeight="700">N</text>
          </g>

          {/* Legend */}
          <g transform="translate(40, 40)">
            <rect width="0" height="0" fill="none" />
          </g>
        </svg>

        {/* Tooltip */}
        {hovered && (
          <div className="hmap__tooltip">
            {(() => {
              const loc = floorLocations.find(l => l.code === hovered);
              return loc ? `${getLocationIcon(loc.type)} ${loc.name} — Floor ${loc.floor}` : '';
            })()}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="hmap__legend">
        <span className="hmap__legend-item"><i style={{ background: '#2e7d32' }} /> Start</span>
        <span className="hmap__legend-item"><i style={{ background: '#d32f2f' }} /> Destination</span>
        <span className="hmap__legend-item"><i style={{ background: '#1565c0' }} /> Route</span>
        <span className="hmap__legend-item"><i style={{ background: '#90caf9' }} /> Corridor</span>
        <span className="hmap__legend-item"><i style={{ background: '#d32f2f', opacity: 0.5 }} /> Blocked</span>
        {wheelchair && <span className="hmap__legend-item"><i style={{ background: '#2e7d32' }} /> Accessible Route</span>}
      </div>
    </div>
  );
}
