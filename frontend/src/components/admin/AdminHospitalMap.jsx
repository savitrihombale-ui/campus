import React, { useState, useMemo } from 'react';
import { ZoomIn, ZoomOut, Maximize, Layers } from 'lucide-react';
import { getLocationColor, getLocationIcon } from '../../utils/helpers';
import './AdminHospitalMap.css';

const CROWD_COLORS = {
  low: { fill: '#e8f5e9', stroke: '#2e7d32', text: '#1b5e20', dot: '#43a047' },
  moderate: { fill: '#fff8e1', stroke: '#ef6c00', text: '#e65100', dot: '#fb8c00' },
  medium: { fill: '#fff8e1', stroke: '#ef6c00', text: '#e65100', dot: '#fb8c00' },
  high: { fill: '#ffebee', stroke: '#c62828', text: '#b71c1c', dot: '#e53935' },
  critical: { fill: '#ffcdd2', stroke: '#b71c1c', text: '#7f0000', dot: '#b71c1c' },
};

const EMERGENCY_TYPES = new Set(['emergency', 'icu', 'bloodbank', 'first-aid', 'exit']);

/**
 * Interactive SVG Hospital Map tailored for Admin Control Centre modules.
 * Supports clickable pathways, clickable rooms, A* route rendering (normal, wheelchair, emergency, comparison),
 * crowd overlays, active visitor pins, elevators/ramps/exits markers, zoom/pan, and floor switching.
 */
export default function AdminHospitalMap({
  locations = [],
  pathways = [],
  floor = 1,
  onFloorChange,
  route = null,
  altRoute = null,
  routeColor = null,
  selectedFrom = null,
  selectedTo = null,
  selectedPathwayId = null,
  onSelectLocation = null,
  onSelectPathway = null,
  crowdMap = null,
  activeVisitors = [],
  highlightMode = 'default',
  title = 'Interactive Hospital Map',
  floors = [1, 2, 3],
}) {
  const [zoom, setZoom] = useState(1);
  const [hoveredLoc, setHoveredLoc] = useState(null);
  const [hoveredPw, setHoveredPw] = useState(null);

  const locByCode = useMemo(() => new Map(locations.map(l => [l.code, l])), [locations]);

  const floorLocations = useMemo(
    () => locations.filter(l => l.floor === floor),
    [locations, floor]
  );

  const floorPathways = useMemo(() => {
    const floorCodes = new Set(floorLocations.map(l => l.code));
    return pathways.filter(pw => {
      const fromCode = typeof pw.from === 'object' ? pw.from?.code : pw.from;
      const toCode = typeof pw.to === 'object' ? pw.to?.code : pw.to;
      return floorCodes.has(fromCode) && floorCodes.has(toCode);
    });
  }, [pathways, floorLocations]);

  const routeCodes = useMemo(() => new Set(route?.path || []), [route]);

  const getFloorSegments = (r) => {
    if (!r?.path?.length) return [];
    const nodes = r.path
      .map(code => locByCode.get(code))
      .filter(l => l && l.floor === floor);
    const segs = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      segs.push({ x1: nodes[i].x, y1: nodes[i].y, x2: nodes[i + 1].x, y2: nodes[i + 1].y });
    }
    return segs;
  };

  const primarySegments = useMemo(() => getFloorSegments(route), [route, locByCode, floor]);
  const altSegments = useMemo(() => getFloorSegments(altRoute), [altRoute, locByCode, floor]);

  const effectiveRouteColor = routeColor || (route?.wheelchair ? '#2e7d32' : highlightMode === 'emergency' ? '#d32f2f' : '#1565c0');

  const floorVisitors = useMemo(
    () => (activeVisitors || []).filter(v => v.floor === floor),
    [activeVisitors, floor]
  );

  // Determine which floors have segments of the active route
  const routeFloors = useMemo(() => {
    if (!route?.path?.length) return new Set();
    return new Set(route.path.map(c => locByCode.get(c)?.floor).filter(Boolean));
  }, [route, locByCode]);

  const getPathwayStroke = (pw) => {
    const isSelected = selectedPathwayId && pw._id === selectedPathwayId;
    if (pw.blocked) return { stroke: '#e53935', strokeWidth: isSelected ? 6 : 4, strokeDasharray: '8,5', opacity: 0.9 };
    if (highlightMode === 'closure') {
      return { stroke: '#43a047', strokeWidth: isSelected ? 5.5 : 3, strokeDasharray: '0', opacity: 0.85 };
    }
    if (highlightMode === 'accessibility') {
      if (!pw.accessible) return { stroke: '#b0bec5', strokeWidth: 2, strokeDasharray: '4,4', opacity: 0.55 };
      if (pw.type === 'ramp' || pw.type === 'elevator') return { stroke: '#00897b', strokeWidth: 3.5, strokeDasharray: '0', opacity: 0.9 };
      return { stroke: '#43a047', strokeWidth: 2.8, strokeDasharray: '0', opacity: 0.8 };
    }
    if (highlightMode === 'emergency') {
      return { stroke: '#90a4ae', strokeWidth: 2.2, strokeDasharray: '0', opacity: 0.65 };
    }
    return { stroke: '#64b5f6', strokeWidth: isSelected ? 5 : 2.5, strokeDasharray: '0', opacity: 0.72 };
  };

  return (
    <div className="ahmap">
      {/* Top Toolbar */}
      <div className="ahmap__toolbar">
        <div className="ahmap__title-group">
          <Layers size={16} className="ahmap__title-icon" />
          <span className="ahmap__title">{title}</span>
          <span className="ahmap__floor-pill">Floor {floor}</span>
        </div>

        <div className="ahmap__controls">
          {onFloorChange && (
            <div className="ahmap__floors">
              {floors.map(f => {
                const hasRoute = routeFloors.has(f);
                return (
                  <button
                    key={f}
                    type="button"
                    className={`ahmap__floor-btn${floor === f ? ' ahmap__floor-btn--active' : ''}`}
                    onClick={() => onFloorChange(f)}
                  >
                    F{f}
                    {hasRoute && <span className="ahmap__floor-dot" title="Route passes through this floor" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="ahmap__zoom">
            <button type="button" onClick={() => setZoom(z => Math.max(0.7, +(z - 0.15).toFixed(2)))} title="Zoom out">
              <ZoomOut size={15} />
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom(z => Math.min(2.2, +(z + 0.15).toFixed(2)))} title="Zoom in">
              <ZoomIn size={15} />
            </button>
            <button type="button" onClick={() => setZoom(1)} title="Reset zoom">
              <Maximize size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="ahmap__viewport">
        <svg
          viewBox="0 0 800 550"
          className="ahmap__svg"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
          <defs>
            <linearGradient id="ahmapBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f5f9ff" />
              <stop offset="100%" stopColor="#e8f3ff" />
            </linearGradient>
            <marker id="ahmapArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill={effectiveRouteColor} />
            </marker>
            <filter id="ahmapShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0a1628" floodOpacity="0.12" />
            </filter>
          </defs>

          {/* Floor Canvas */}
          <rect x="14" y="14" width="772" height="522" rx="16" fill="url(#ahmapBg)" stroke="#bbdefb" strokeWidth="1.5" />

          {/* Architectural Grid */}
          {Array.from({ length: 14 }, (_, i) => (
            <line key={`vg${i}`} x1={14 + (i + 1) * 51.5} y1="14" x2={14 + (i + 1) * 51.5} y2="536" stroke="#dcecfb" strokeWidth="0.6" />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`hg${i}`} x1="14" y1={14 + (i + 1) * 52.2} x2="786" y2={14 + (i + 1) * 52.2} stroke="#dcecfb" strokeWidth="0.6" />
          ))}

          {/* Pathways */}
          {floorPathways.map((pw, idx) => {
            const fromCode = typeof pw.from === 'object' ? pw.from?.code : pw.from;
            const toCode = typeof pw.to === 'object' ? pw.to?.code : pw.to;
            const a = locByCode.get(fromCode);
            const b = locByCode.get(toCode);
            if (!a || !b) return null;

            const style = getPathwayStroke(pw);
            const isSelected = selectedPathwayId && pw._id === selectedPathwayId;
            const isHovered = hoveredPw?._id === pw._id;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;

            return (
              <g
                key={pw._id || idx}
                onClick={() => onSelectPathway && onSelectPathway(pw)}
                onMouseEnter={() => setHoveredPw({ ...pw, fromName: a.name, toName: b.name })}
                onMouseLeave={() => setHoveredPw(null)}
                style={{ cursor: onSelectPathway ? 'pointer' : 'default' }}
              >
                {/* Wide hit area for easy clicking */}
                {onSelectPathway && (
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth="16" />
                )}
                {(isSelected || isHovered) && (
                  <line
                    x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                    stroke={isSelected ? '#00bcd4' : '#1565c0'}
                    strokeWidth="10"
                    strokeLinecap="round"
                    opacity="0.3"
                  />
                )}
                <line
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  {...style}
                  strokeLinecap="round"
                />
                {pw.blocked && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <circle r="8" fill="#d32f2f" stroke="white" strokeWidth="1.5" />
                    <path d="M-3.5,-3.5 L3.5,3.5 M3.5,-3.5 L-3.5,3.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
                  </g>
                )}
              </g>
            );
          })}

          {/* Comparison / Alternative Baseline Route (dashed) */}
          {altSegments.map((seg, i) => (
            <line
              key={`alt-${i}`}
              x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
              stroke="#78909c"
              strokeWidth="4"
              strokeDasharray="6,6"
              strokeLinecap="round"
              opacity="0.65"
            />
          ))}

          {/* Active A* Calculated Route */}
          {primarySegments.map((seg, i) => (
            <g key={`route-${i}`}>
              <line
                x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
                stroke="white"
                strokeWidth="9"
                strokeLinecap="round"
                opacity="0.75"
              />
              <line
                x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
                stroke={effectiveRouteColor}
                strokeWidth="5.5"
                strokeLinecap="round"
                className="ahmap__route-anim"
                markerEnd={i === primarySegments.length - 1 ? 'url(#ahmapArrow)' : undefined}
              />
            </g>
          ))}

          {/* Locations (Rooms, Corridors, Elevators, Ramps, Exits) */}
          {floorLocations.map(loc => {
            const isCorridor = loc.type === 'corridor';
            const baseColors = getLocationColor(loc.type);
            const crowdInfo = crowdMap?.get?.(loc.code);
            const crowdStyle = crowdInfo ? CROWD_COLORS[crowdInfo.crowdLevel] : null;

            const isStart = loc.code === selectedFrom || route?.path?.[0] === loc.code;
            const isDest = loc.code === selectedTo || (route?.path?.length > 1 && route?.path?.[route.path.length - 1] === loc.code);
            const onRoute = routeCodes.has(loc.code);
            const isEmg = EMERGENCY_TYPES.has(loc.type);
            const isSpecialAccess = loc.type === 'elevator' || loc.type === 'ramp';

            if (isCorridor) {
              const cFill = crowdStyle ? crowdStyle.dot : onRoute ? effectiveRouteColor : '#90caf9';
              return (
                <g
                  key={loc.code}
                  transform={`translate(${loc.x}, ${loc.y})`}
                  onClick={() => onSelectLocation && onSelectLocation(loc)}
                  onMouseEnter={() => setHoveredLoc(loc)}
                  onMouseLeave={() => setHoveredLoc(null)}
                  style={{ cursor: onSelectLocation ? 'pointer' : 'default' }}
                >
                  {crowdInfo?.crowdLevel === 'high' && (
                    <circle r="16" fill="rgba(229,57,53,0.2)" className="ahmap__pulse" />
                  )}
                  <circle
                    r={onRoute ? 9 : 7}
                    fill={cFill}
                    stroke="white"
                    strokeWidth="2"
                  />
                </g>
              );
            }

            const w = 88;
            const h = 48;
            const fill = isStart
              ? '#c8e6c9'
              : isDest
              ? '#ffcdd2'
              : crowdStyle
              ? crowdStyle.fill
              : highlightMode === 'accessibility' && !loc.accessible
              ? '#eceff1'
              : baseColors.fill;

            const stroke = isStart
              ? '#2e7d32'
              : isDest
              ? '#d32f2f'
              : crowdStyle
              ? crowdStyle.stroke
              : onRoute
              ? effectiveRouteColor
              : highlightMode === 'emergency' && isEmg
              ? '#d32f2f'
              : highlightMode === 'accessibility' && isSpecialAccess
              ? '#00897b'
              : baseColors.stroke;

            return (
              <g
                key={loc.code}
                transform={`translate(${loc.x - w / 2}, ${loc.y - h / 2})`}
                onClick={() => onSelectLocation && onSelectLocation(loc)}
                onMouseEnter={() => setHoveredLoc(loc)}
                onMouseLeave={() => setHoveredLoc(null)}
                style={{ cursor: onSelectLocation ? 'pointer' : 'default' }}
                className="ahmap__node"
              >
                {highlightMode === 'emergency' && isEmg && (
                  <rect x="-3" y="-3" width={w + 6} height={h + 6} rx="11" fill="none" stroke="rgba(211,47,47,0.35)" strokeWidth="3" />
                )}
                <rect
                  width={w}
                  height={h}
                  rx="9"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isStart || isDest ? 3 : onRoute ? 2.5 : 1.5}
                  filter="url(#ahmapShadow)"
                />
                <text x={w / 2} y="18" textAnchor="middle" fontSize="11">
                  {getLocationIcon(loc.type)}
                </text>
                <text x={w / 2} y="32" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={crowdStyle ? crowdStyle.text : baseColors.text}>
                  {loc.name.length > 13 ? loc.name.slice(0, 12) + '…' : loc.name}
                </text>
                <text x={w / 2} y="43" textAnchor="middle" fontSize="7" fill={crowdStyle ? crowdStyle.text : baseColors.text} opacity="0.72">
                  {crowdInfo ? `${crowdInfo.crowdLevel.toUpperCase()}${crowdInfo.personCount ? ` (${crowdInfo.personCount})` : ''}` : loc.code}
                </text>

                {/* Start / Destination Corner Pins */}
                {isStart && (
                  <g transform={`translate(${w - 6}, 6)`}>
                    <circle r="7" fill="#2e7d32" stroke="white" strokeWidth="1.5" />
                    <text y="3" textAnchor="middle" fontSize="8" fontWeight="800" fill="white">S</text>
                  </g>
                )}
                {isDest && (
                  <g transform={`translate(${w - 6}, 6)`}>
                    <circle r="7" fill="#d32f2f" stroke="white" strokeWidth="1.5" />
                    <text y="3" textAnchor="middle" fontSize="8" fontWeight="800" fill="white">D</text>
                  </g>
                )}
                {highlightMode === 'accessibility' && !loc.accessible && (
                  <g transform="translate(8, 8)">
                    <circle r="6" fill="#78909c" stroke="white" strokeWidth="1" />
                    <text y="3" textAnchor="middle" fontSize="7" fontWeight="700" fill="white">!</text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Live Active Visitor Pins */}
          {floorVisitors.map((v, idx) => {
            const loc = locByCode.get(v.locationCode);
            if (!loc) return null;
            const offset = (idx % 3) * 10 - 10;
            return (
              <g key={v.visitorId || idx} transform={`translate(${loc.x + offset}, ${loc.y - 24})`}>
                <circle r="11" fill="rgba(21,101,192,0.22)" className="ahmap__pulse" />
                <circle r="6.5" fill="#1565c0" stroke="white" strokeWidth="2" />
                <title>{`Visitor ${v.visitorId} @ ${loc.name}`}</title>
              </g>
            );
          })}

          {/* Compass */}
          <g transform="translate(756, 48)" opacity="0.75">
            <circle r="16" fill="white" stroke="#90caf9" strokeWidth="1.5" />
            <path d="M0,-10 L3.5,4 L0,1.5 L-3.5,4 Z" fill="#1565c0" />
            <text y="26" textAnchor="middle" fontSize="8.5" fill="#546e7a" fontWeight="700">N</text>
          </g>
        </svg>

        {/* Hover Tooltip */}
        {(hoveredLoc || hoveredPw) && (
          <div className="ahmap__tooltip">
            {hoveredLoc && (
              <span>
                {getLocationIcon(hoveredLoc.type)} <strong>{hoveredLoc.name}</strong> ({hoveredLoc.code}) · Floor {hoveredLoc.floor} · {hoveredLoc.accessible ? '♿ Accessible' : '🪜 Stairs Only'}
                {crowdMap?.get?.(hoveredLoc.code) && ` · Crowd: ${crowdMap.get(hoveredLoc.code).crowdLevel.toUpperCase()}`}
              </span>
            )}
            {!hoveredLoc && hoveredPw && (
              <span>
                🛤️ <strong>{hoveredPw.fromName} ↔ {hoveredPw.toName}</strong> · {hoveredPw.distance}m ({hoveredPw.type}) · {hoveredPw.blocked ? '🚫 BLOCKED' : '✅ Open'}
                {onSelectPathway && ' · Click to select'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="ahmap__legend">
        <span className="ahmap__leg-item"><i style={{ background: '#2e7d32' }} /> Start (S)</span>
        <span className="ahmap__leg-item"><i style={{ background: '#d32f2f' }} /> Destination (D)</span>
        <span className="ahmap__leg-item"><i style={{ background: effectiveRouteColor }} /> A* Active Path</span>
        {altRoute?.path?.length > 0 && (
          <span className="ahmap__leg-item"><i style={{ background: '#78909c' }} /> Standard / Baseline Path</span>
        )}
        <span className="ahmap__leg-item"><i style={{ background: '#43a047' }} /> Open Pathway</span>
        <span className="ahmap__leg-item"><i style={{ background: '#e53935' }} /> Blocked Pathway</span>
        {highlightMode === 'accessibility' && (
          <span className="ahmap__leg-item"><i style={{ background: '#00897b' }} /> Elevator / Ramp</span>
        )}
        {highlightMode === 'crowd' && (
          <>
            <span className="ahmap__leg-item"><i style={{ background: '#43a047' }} /> Low Crowd</span>
            <span className="ahmap__leg-item"><i style={{ background: '#fb8c00' }} /> Moderate</span>
            <span className="ahmap__leg-item"><i style={{ background: '#e53935' }} /> High Crowd</span>
          </>
        )}
        {floorVisitors.length > 0 && (
          <span className="ahmap__leg-item"><i style={{ background: '#1565c0', borderRadius: '50%' }} /> Active Visitor ({floorVisitors.length})</span>
        )}
      </div>
    </div>
  );
}
