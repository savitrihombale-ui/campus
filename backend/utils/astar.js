/**
 * A* Shortest Path Algorithm
 * f(n) = g(n) + h(n)
 * g(n) = actual cost from start node
 * h(n) = Euclidean distance heuristic to goal
 */

class MinHeap {
  constructor() {
    this.heap = [];
  }
  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }
  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[parent].f <= this.heap[i].f) break;
      [this.heap[parent], this.heap[i]] = [this.heap[i], this.heap[parent]];
      i = parent;
    }
  }
  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.heap[l].f < this.heap[smallest].f) smallest = l;
      if (r < n && this.heap[r].f < this.heap[smallest].f) smallest = r;
      if (smallest === i) break;
      [this.heap[smallest], this.heap[i]] = [this.heap[i], this.heap[smallest]];
      i = smallest;
    }
  }
  get size() { return this.heap.length; }
}

/**
 * Euclidean heuristic between two nodes.
 * SVG coordinates range 0-800 pixels, actual distances are in meters.
 * The hospital map spans ~800px ≈ 150m, so scale = 150/800 ≈ 0.1875
 * We use 0.15 (slightly under-estimate to keep heuristic admissible).
 * Floor-change penalty = elevator distance (15m per floor transition).
 */
const SVG_TO_METERS = 0.15;

function heuristic(nodeA, nodeB) {
  const dx = nodeA.x - nodeB.x;
  const dy = nodeA.y - nodeB.y;
  const pixelDist = Math.sqrt(dx * dx + dy * dy);
  const meterDist = pixelDist * SVG_TO_METERS;
  // Add floor difference penalty (15m per floor, via elevator)
  const floorPenalty = Math.abs((nodeA.floor || 1) - (nodeB.floor || 1)) * 15;
  return meterDist + floorPenalty;
}

/**
 * Run A* algorithm
 * @param {Object} graph - { nodes: Map<code, {code,name,x,y,floor,accessible}>, edges: Map<code, [{to,distance,type,accessible,blocked}]> }
 * @param {string} startCode - start location code
 * @param {string} goalCode - goal location code
 * @param {boolean} wheelchair - if true, skip non-accessible edges
 * @returns {{ path, totalDistance, estimatedTime, instructions, found }}
 */
function astar(graph, startCode, goalCode, wheelchair = false) {
  const { nodes, edges } = graph;

  if (!nodes.has(startCode) || !nodes.has(goalCode)) {
    return { found: false, path: [], totalDistance: 0, estimatedTime: 0, instructions: ['Location not found in map data.'] };
  }

  if (startCode === goalCode) {
    return { found: true, path: [startCode], totalDistance: 0, estimatedTime: 0, instructions: ['You are already at the destination.'] };
  }

  const openSet = new MinHeap();
  const gScore = new Map(); // actual cost from start
  const cameFrom = new Map(); // parent tracking
  const closed = new Set();

  gScore.set(startCode, 0);

  const startNode = nodes.get(startCode);
  const goalNode = nodes.get(goalCode);
  const h0 = heuristic(startNode, goalNode);

  openSet.push({ code: startCode, f: h0 });

  while (openSet.size > 0) {
    const current = openSet.pop();
    const currentCode = current.code;

    if (currentCode === goalCode) {
      // Reconstruct path
      const path = [];
      let cur = goalCode;
      while (cur !== undefined) {
        path.unshift(cur);
        cur = cameFrom.get(cur);
      }
      const totalDistance = gScore.get(goalCode);
      const estimatedTime = parseFloat((totalDistance / 80).toFixed(1)); // avg 80m/min walking speed
      const instructions = buildInstructions(path, nodes, edges);
      return { found: true, path, totalDistance: parseFloat(totalDistance.toFixed(1)), estimatedTime, instructions };
    }

    if (closed.has(currentCode)) continue;
    closed.add(currentCode);

    const neighbors = edges.get(currentCode) || [];
    for (const edge of neighbors) {
      if (edge.blocked) continue;
      if (wheelchair && !edge.accessible) continue;

      const tentativeG = (gScore.get(currentCode) ?? Infinity) + edge.distance;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        gScore.set(edge.to, tentativeG);
        cameFrom.set(edge.to, currentCode);
        const neighborNode = nodes.get(edge.to);
        if (!neighborNode) continue;
        const h = heuristic(neighborNode, goalNode);
        const f = tentativeG + h;
        openSet.push({ code: edge.to, f });
      }
    }
  }

  return { found: false, path: [], totalDistance: 0, estimatedTime: 0, instructions: ['No path found. Some corridors may be blocked or inaccessible.'] };
}

/**
 * Build human-readable turn-by-turn instructions
 */
function buildInstructions(path, nodes, edges) {
  if (path.length <= 1) return ['You are at the destination.'];
  const instructions = [];
  instructions.push(`Start at ${nodes.get(path[0])?.name || path[0]}`);

  for (let i = 0; i < path.length - 1; i++) {
    const from = nodes.get(path[i]);
    const to = nodes.get(path[i + 1]);
    // Find the edge
    const edgeList = edges.get(path[i]) || [];
    const edge = edgeList.find(e => e.to === path[i + 1]);
    const dist = edge ? edge.distance : 0;
    const type = edge ? edge.type : 'corridor';

    if (type === 'elevator') {
      instructions.push(`Take elevator from ${from?.name} (Floor ${from?.floor}) to ${to?.name} (Floor ${to?.floor})`);
    } else if (type === 'stairs') {
      instructions.push(`Use stairs from ${from?.name} (Floor ${from?.floor}) to ${to?.name} (Floor ${to?.floor})`);
    } else if (type === 'ramp') {
      instructions.push(`Use ramp from ${from?.name} to ${to?.name} (${dist}m)`);
    } else {
      instructions.push(`Walk ${dist}m to ${to?.name}`);
    }
  }

  instructions.push(`Arrive at ${nodes.get(path[path.length - 1])?.name || path[path.length - 1]}`);
  return instructions;
}

/**
 * Build graph from locations and pathways arrays (from DB)
 */
function buildGraph(locations, pathways) {
  const nodes = new Map();
  const edges = new Map();

  for (const loc of locations) {
    nodes.set(loc.code, {
      code: loc.code,
      name: loc.name,
      x: loc.x,
      y: loc.y,
      floor: loc.floor,
      accessible: loc.accessible,
      type: loc.type,
    });
    edges.set(loc.code, []);
  }

  for (const pw of pathways) {
    const fromCode = typeof pw.from === 'object' ? pw.from.code : pw.from;
    const toCode = typeof pw.to === 'object' ? pw.to.code : pw.to;
    if (!fromCode || !toCode) continue;

    const edgeData = {
      to: toCode,
      distance: pw.distance,
      accessible: pw.accessible,
      blocked: pw.blocked,
      type: pw.type,
    };

    if (edges.has(fromCode)) {
      edges.get(fromCode).push(edgeData);
    }

    if (pw.bidirectional !== false) {
      const reverseData = { ...edgeData, to: fromCode };
      if (edges.has(toCode)) {
        edges.get(toCode).push(reverseData);
      }
    }
  }

  return { nodes, edges };
}

module.exports = { astar, buildGraph };
