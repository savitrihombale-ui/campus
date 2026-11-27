/**
 * Client-side A* Algorithm
 * f(n) = g(n) + h(n)
 * Works on the static hospital map data for offline demo
 */

class MinHeap {
  constructor() { this.heap = []; }
  push(item) { this.heap.push(item); this._up(this.heap.length - 1); }
  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) { this.heap[0] = last; this._down(0); }
    return top;
  }
  _up(i) {
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.heap[p].f <= this.heap[i].f) break;
      [this.heap[p], this.heap[i]] = [this.heap[i], this.heap[p]]; i = p;
    }
  }
  _down(i) {
    const n = this.heap.length;
    while (true) {
      let s = i, l = 2*i+1, r = 2*i+2;
      if (l < n && this.heap[l].f < this.heap[s].f) s = l;
      if (r < n && this.heap[r].f < this.heap[s].f) s = r;
      if (s === i) break;
      [this.heap[s], this.heap[i]] = [this.heap[i], this.heap[s]]; i = s;
    }
  }
  get size() { return this.heap.length; }
}

const SVG_TO_METERS = 0.15;

function heuristic(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const pixelDist = Math.sqrt(dx * dx + dy * dy);
  const meterDist = pixelDist * SVG_TO_METERS;
  // Floor penalty (15m per floor transition)
  const floorPenalty = Math.abs((a.floor || 1) - (b.floor || 1)) * 15;
  return meterDist + floorPenalty;
}

/**
 * Run A* on a graph built from locations array + edges array
 * locations: [{code, name, x, y, floor, accessible}]
 * edges: [{from: code, to: code, distance, accessible, blocked, type}]
 */
export function runAstar(locations, edges, startCode, goalCode, wheelchair = false) {
  const nodes = new Map(locations.map(l => [l.code, l]));
  const adj = new Map(locations.map(l => [l.code, []]));

  for (const e of edges) {
    if (!adj.has(e.from) || !adj.has(e.to)) continue;
    adj.get(e.from).push({ to: e.to, distance: e.distance, accessible: e.accessible, blocked: e.blocked, type: e.type });
    if (e.bidirectional !== false) {
      adj.get(e.to).push({ to: e.from, distance: e.distance, accessible: e.accessible, blocked: e.blocked, type: e.type });
    }
  }

  if (!nodes.has(startCode) || !nodes.has(goalCode)) {
    return { found: false, path: [], totalDistance: 0, estimatedTime: 0, instructions: ['Location not found.'] };
  }
  if (startCode === goalCode) {
    return { found: true, path: [startCode], totalDistance: 0, estimatedTime: 0, instructions: ['You are already at the destination.'] };
  }

  const gScore = new Map();
  const cameFrom = new Map();
  const closed = new Set();
  const pq = new MinHeap();

  gScore.set(startCode, 0);
  pq.push({ code: startCode, f: heuristic(nodes.get(startCode), nodes.get(goalCode)) });

  while (pq.size > 0) {
    const { code } = pq.pop();
    if (code === goalCode) {
      const path = [];
      let cur = goalCode;
      while (cur !== undefined) { path.unshift(cur); cur = cameFrom.get(cur); }
      const totalDistance = parseFloat((gScore.get(goalCode) || 0).toFixed(1));
      const estimatedTime = parseFloat((totalDistance / 80).toFixed(1));
      const instructions = buildInstructions(path, nodes, adj);
      return { found: true, path, totalDistance, estimatedTime, instructions };
    }
    if (closed.has(code)) continue;
    closed.add(code);

    for (const edge of (adj.get(code) || [])) {
      if (edge.blocked) continue;
      if (wheelchair && !edge.accessible) continue;
      const tg = (gScore.get(code) ?? 0) + edge.distance;
      if (tg < (gScore.get(edge.to) ?? Infinity)) {
        gScore.set(edge.to, tg);
        cameFrom.set(edge.to, code);
        const neighbor = nodes.get(edge.to);
        if (!neighbor) continue;
        pq.push({ code: edge.to, f: tg + heuristic(neighbor, nodes.get(goalCode)) });
      }
    }
  }

  return { found: false, path: [], totalDistance: 0, estimatedTime: 0, instructions: ['No path found. Some corridors may be blocked.'] };
}

function buildInstructions(path, nodes, adj) {
  if (path.length <= 1) return ['You are at the destination.'];
  const steps = [`🏥 Start at ${nodes.get(path[0])?.name || path[0]}`];
  for (let i = 0; i < path.length - 1; i++) {
    const from = nodes.get(path[i]);
    const to = nodes.get(path[i+1]);
    const edges = adj.get(path[i]) || [];
    const edge = edges.find(e => e.to === path[i+1]);
    const dist = edge?.distance || 0;
    const type = edge?.type || 'corridor';
    if (type === 'elevator') steps.push(`🛗 Take elevator: ${from?.name} (Floor ${from?.floor}) → ${to?.name} (Floor ${to?.floor})`);
    else if (type === 'stairs') steps.push(`🪜 Use stairs: ${from?.name} (Floor ${from?.floor}) → ${to?.name} (Floor ${to?.floor})`);
    else if (type === 'ramp') steps.push(`♿ Use ramp: Walk ${dist}m to ${to?.name}`);
    else steps.push(`🚶 Walk ${dist}m to ${to?.name}`);
  }
  steps.push(`📍 Arrived at ${nodes.get(path[path.length-1])?.name || path[path.length-1]}`);
  return steps;
}

export default runAstar;
