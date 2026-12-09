import { parseCornerRadius, resolveShapeBorderRadius } from './styleHelpers';

const KAPPA = 0.5522847498;

let nodeSeq = 1;
export function makePathNodeId(prefix = 'pt') {
  nodeSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${nodeSeq}-${Math.floor(Math.random() * 1000)}`;
}

function r2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function clonePathNodes(nodes = []) {
  return (nodes || []).map((n) => ({ ...n }));
}

export function buildCustomSvgPathD(customPath) {
  const nodes = customPath?.nodes || [];
  if (nodes.length === 0) return '';
  if (nodes.length === 1) return `M ${r2(nodes[0].x)},${r2(nodes[0].y)}`;

  const closed = Boolean(customPath?.closed);
  const segCount = closed ? nodes.length : nodes.length - 1;
  const parts = [`M ${r2(nodes[0].x)},${r2(nodes[0].y)}`];

  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
    const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);
    if (!hasOut && !hasIn) {
      parts.push(`L ${r2(b.x)},${r2(b.y)}`);
    } else {
      const c1x = hasOut ? a.outX : a.x;
      const c1y = hasOut ? a.outY : a.y;
      const c2x = hasIn ? b.inX : b.x;
      const c2y = hasIn ? b.inY : b.y;
      parts.push(`C ${r2(c1x)},${r2(c1y)} ${r2(c2x)},${r2(c2y)} ${r2(b.x)},${r2(b.y)}`);
    }
  }

  if (closed) parts.push('Z');
  return parts.join(' ');
}

export function buildSegmentSvgD(a, b) {
  if (!a || !b) return '';
  const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
  const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);
  if (!hasOut && !hasIn) {
    return `M ${r2(a.x)},${r2(a.y)} L ${r2(b.x)},${r2(b.y)}`;
  }
  const c1x = hasOut ? a.outX : a.x;
  const c1y = hasOut ? a.outY : a.y;
  const c2x = hasIn ? b.inX : b.x;
  const c2y = hasIn ? b.inY : b.y;
  return `M ${r2(a.x)},${r2(a.y)} C ${r2(c1x)},${r2(c1y)} ${r2(c2x)},${r2(c2y)} ${r2(b.x)},${r2(b.y)}`;
}

export function getSegmentEndpoints(customPath, segIdx) {
  const nodes = customPath?.nodes || [];
  if (nodes.length < 2) return null;
  const closed = Boolean(customPath?.closed);
  const maxSeg = closed ? nodes.length : nodes.length - 1;
  if (segIdx < 0 || segIdx >= maxSeg) return null;
  return {
    a: nodes[segIdx],
    b: nodes[(segIdx + 1) % nodes.length],
    nextIdx: (segIdx + 1) % nodes.length,
  };
}

export function evaluateSegmentPoint(a, b, t) {
  const mt = 1 - t;
  const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
  const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);
  if (!hasOut && !hasIn) {
    return {
      x: mt * a.x + t * b.x,
      y: mt * a.y + t * b.y,
    };
  }
  const c1x = hasOut ? a.outX : a.x;
  const c1y = hasOut ? a.outY : a.y;
  const c2x = hasIn ? b.inX : b.x;
  const c2y = hasIn ? b.inY : b.y;
  return {
    x: mt * mt * mt * a.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * b.x,
    y: mt * mt * mt * a.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * b.y,
  };
}

export function findClosestSegmentT(customPath, nx, ny) {
  const nodes = customPath?.nodes || [];
  const closed = Boolean(customPath?.closed);
  const segCount = closed ? nodes.length : nodes.length - 1;
  let bestSeg = -1;
  let bestT = 0.5;
  let bestDistSq = Infinity;
  const samples = 24;

  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    for (let s = 1; s < samples; s++) {
      const t = s / samples;
      const p = evaluateSegmentPoint(a, b, t);
      const dx = p.x - nx;
      const dy = p.y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestSeg = i;
        bestT = t;
      }
    }
  }
  return { segIdx: bestSeg, t: bestT, distSq: bestDistSq };
}

export function insertPointOnSegment(customPath, segIdx, t = 0.5) {
  const nodes = clonePathNodes(customPath?.nodes || []);
  const closed = Boolean(customPath?.closed);
  const maxSeg = closed ? nodes.length : nodes.length - 1;
  if (segIdx < 0 || segIdx >= maxSeg) return { customPath, insertedId: null };

  const aIdx = segIdx;
  const bIdx = (segIdx + 1) % nodes.length;
  const a = nodes[aIdx];
  const b = nodes[bIdx];
  const clampedT = Math.max(0.05, Math.min(0.95, t));

  const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
  const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);

  let newNode;
  if (!hasOut && !hasIn) {
    newNode = {
      id: makePathNodeId(),
      x: r2(a.x + (b.x - a.x) * clampedT),
      y: r2(a.y + (b.y - a.y) * clampedT),
      type: 'corner',
    };
  } else {
    // De Casteljau split of cubic Bezier at clampedT
    const p0x = a.x;
    const p0y = a.y;
    const p1x = hasOut ? a.outX : a.x;
    const p1y = hasOut ? a.outY : a.y;
    const p2x = hasIn ? b.inX : b.x;
    const p2y = hasIn ? b.inY : b.y;
    const p3x = b.x;
    const p3y = b.y;

    const lerp = (u, v) => u + (v - u) * clampedT;
    const q0x = lerp(p0x, p1x);
    const q0y = lerp(p0y, p1y);
    const q1x = lerp(p1x, p2x);
    const q1y = lerp(p1y, p2y);
    const q2x = lerp(p2x, p3x);
    const q2y = lerp(p2y, p3y);

    const r0x = lerp(q0x, q1x);
    const r0y = lerp(q0y, q1y);
    const r1x = lerp(q1x, q2x);
    const r1y = lerp(q1y, q2y);

    const sx = lerp(r0x, r1x);
    const sy = lerp(r0y, r1y);

    a.outX = r2(q0x);
    a.outY = r2(q0y);
    b.inX = r2(q2x);
    b.inY = r2(q2y);

    newNode = {
      id: makePathNodeId(),
      x: r2(sx),
      y: r2(sy),
      type: 'smooth',
      inX: r2(r0x),
      inY: r2(r0y),
      outX: r2(r1x),
      outY: r2(r1y),
    };
  }

  nodes.splice(aIdx + 1, 0, newNode);
  return {
    customPath: { ...customPath, nodes },
    insertedId: newNode.id,
  };
}

function toNodeIdSet(nodeIdSet) {
  if (nodeIdSet instanceof Set) return nodeIdSet;
  if (Array.isArray(nodeIdSet)) return new Set(nodeIdSet);
  return new Set();
}

export function deleteNodesFromPath(customPath, nodeIdSet) {
  const idSet = toNodeIdSet(nodeIdSet);
  const nodes = clonePathNodes(customPath?.nodes || []);
  const minKeep = customPath?.closed ? 3 : 2;
  if (nodes.length <= minKeep) return customPath;

  const kept = nodes.filter((n) => !idSet.has(n.id));
  if (kept.length < minKeep) {
    return customPath;
  }
  return {
    ...customPath,
    nodes: kept,
  };
}

export function convertNodesToSmooth(customPath, nodeIdSet) {
  const idSet = toNodeIdSet(nodeIdSet);
  const nodes = clonePathNodes(customPath?.nodes || []);
  const closed = Boolean(customPath?.closed);
  const len = nodes.length;
  if (len < 2) return customPath;

  for (let i = 0; i < len; i++) {
    const node = nodes[i];
    if (!idSet.has(node.id)) continue;

    const prev = i > 0 ? nodes[i - 1] : closed ? nodes[len - 1] : null;
    const next = i < len - 1 ? nodes[i + 1] : closed ? nodes[0] : null;

    let tx = 0;
    let ty = 0;
    if (prev && next) {
      tx = next.x - prev.x;
      ty = next.y - prev.y;
    } else if (next) {
      tx = next.x - node.x;
      ty = next.y - node.y;
    } else if (prev) {
      tx = node.x - prev.x;
      ty = node.y - prev.y;
    }

    const tLen = Math.hypot(tx, ty) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const dPrev = prev ? Math.hypot(node.x - prev.x, node.y - prev.y) * 0.28 : 14;
    const dNext = next ? Math.hypot(next.x - node.x, next.y - node.y) * 0.28 : 14;

    node.type = 'smooth';
    if (prev) {
      node.inX = r2(node.x - ux * dPrev);
      node.inY = r2(node.y - uy * dPrev);
    }
    if (next) {
      node.outX = r2(node.x + ux * dNext);
      node.outY = r2(node.y + uy * dNext);
    }
  }

  return { ...customPath, nodes };
}

export function convertNodesToSymmetric(customPath, nodeIdSet) {
  const idSet = toNodeIdSet(nodeIdSet);
  const nodes = clonePathNodes(customPath?.nodes || []);
  const closed = Boolean(customPath?.closed);
  const len = nodes.length;
  if (len < 2) return customPath;

  for (let i = 0; i < len; i++) {
    const node = nodes[i];
    if (!idSet.has(node.id)) continue;

    const prev = i > 0 ? nodes[i - 1] : closed ? nodes[len - 1] : null;
    const next = i < len - 1 ? nodes[i + 1] : closed ? nodes[0] : null;

    let tx = 0;
    let ty = 0;
    if (prev && next) {
      tx = next.x - prev.x;
      ty = next.y - prev.y;
    } else if (next) {
      tx = next.x - node.x;
      ty = next.y - node.y;
    } else if (prev) {
      tx = node.x - prev.x;
      ty = node.y - prev.y;
    }

    const tLen = Math.hypot(tx, ty) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const dPrev = prev ? Math.hypot(node.x - prev.x, node.y - prev.y) * 0.28 : 14;
    const dNext = next ? Math.hypot(next.x - node.x, next.y - node.y) * 0.28 : 14;
    const symDist = r2(Math.max(8, Math.min(28, (dPrev + dNext) / 2)));

    node.type = 'symmetric';
    if (prev) {
      node.inX = r2(node.x - ux * symDist);
      node.inY = r2(node.y - uy * symDist);
    }
    if (next) {
      node.outX = r2(node.x + ux * symDist);
      node.outY = r2(node.y + uy * symDist);
    }
  }

  return { ...customPath, nodes };
}

export function convertSegmentToCurve(customPath, segIdx) {
  const nodes = clonePathNodes(customPath?.nodes || []);
  const closed = Boolean(customPath?.closed);
  const maxSeg = closed ? nodes.length : nodes.length - 1;
  if (segIdx < 0 || segIdx >= maxSeg) return customPath;

  const a = nodes[segIdx];
  const b = nodes[(segIdx + 1) % nodes.length];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // Add a subtle perpendicular bow so converting a straight edge into a curve is immediately visible & editable
  const nx = -dy / len;
  const ny = dx / len;
  const bow = Math.min(14, len * 0.18);

  a.outX = r2(a.x + dx * 0.33 + nx * bow);
  a.outY = r2(a.y + dy * 0.33 + ny * bow);
  b.inX = r2(a.x + dx * 0.67 + nx * bow);
  b.inY = r2(a.y + dy * 0.67 + ny * bow);

  return { ...customPath, nodes };
}

export function convertNodesToCorner(customPath, nodeIdSet) {
  const idSet = toNodeIdSet(nodeIdSet);
  const nodes = clonePathNodes(customPath?.nodes || []);
  for (const node of nodes) {
    if (!idSet.has(node.id)) continue;
    node.type = 'corner';
    delete node.inX;
    delete node.inY;
    delete node.outX;
    delete node.outY;
  }
  return { ...customPath, nodes };
}

export function convertSegmentToLine(customPath, segIdx) {
  const nodes = clonePathNodes(customPath?.nodes || []);
  const closed = Boolean(customPath?.closed);
  const maxSeg = closed ? nodes.length : nodes.length - 1;
  if (segIdx < 0 || segIdx >= maxSeg) return customPath;

  const a = nodes[segIdx];
  const b = nodes[(segIdx + 1) % nodes.length];
  delete a.outX;
  delete a.outY;
  delete b.inX;
  delete b.inY;
  return { ...customPath, nodes };
}

export function canvasPointToLocalNormalized(canvasX, canvasY, el) {
  const w = Math.max(1, Number(el.w || 100));
  const h = Math.max(1, Number(el.h || 100));
  const cx = Number(el.x || 0) + w / 2;
  const cy = Number(el.y || 0) + h / 2;
  const rot = Number(el.style?.rotation || 0);
  const rad = (-rot * Math.PI) / 180;
  const rx = canvasX - cx;
  const ry = canvasY - cy;
  let lx = rx * Math.cos(rad) - ry * Math.sin(rad);
  let ly = rx * Math.sin(rad) + ry * Math.cos(rad);
  if (el.style?.flipX) lx = -lx;
  if (el.style?.flipY) ly = -ly;
  return {
    nx: ((lx + w / 2) / w) * 100,
    ny: ((ly + h / 2) / h) * 100,
  };
}

export function clientDeltaToLocalNormalizedDelta(dxCanvas, dyCanvas, el) {
  const w = Math.max(1, Number(el.w || 100));
  const h = Math.max(1, Number(el.h || 100));
  const rot = Number(el.style?.rotation || 0);
  const rad = (-rot * Math.PI) / 180;
  let lx = dxCanvas * Math.cos(rad) - dyCanvas * Math.sin(rad);
  let ly = dxCanvas * Math.sin(rad) + dyCanvas * Math.cos(rad);
  if (el.style?.flipX) lx = -lx;
  if (el.style?.flipY) ly = -ly;
  return {
    dnx: (lx / w) * 100,
    dny: (ly / h) * 100,
  };
}

function cubicExtrema1D(p0, p1, p2, p3) {
  const values = [p0, p3];
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const evalAt = (t) => {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
  };
  if (Math.abs(a) < 1e-8) {
    if (Math.abs(b) > 1e-8) {
      const t = -c / b;
      if (t > 0 && t < 1) values.push(evalAt(t));
    }
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      const t1 = (-b + sq) / (2 * a);
      const t2 = (-b - sq) / (2 * a);
      if (t1 > 0 && t1 < 1) values.push(evalAt(t1));
      if (t2 > 0 && t2 < 1) values.push(evalAt(t2));
    }
  }
  return values;
}

export function refitCustomShapeBounds(el, customPath) {
  const nodes = customPath?.nodes || [];
  if (nodes.length === 0) {
    return { x: el.x, y: el.y, w: el.w, h: el.h, customPath };
  }

  const oldW = Math.max(1, Number(el.w || 100));
  const oldH = Math.max(1, Number(el.h || 100));
  const toLocalX = (nx) => (nx / 100) * oldW - oldW / 2;
  const toLocalY = (ny) => (ny / 100) * oldH - oldH / 2;

  let minLX = Infinity;
  let maxLX = -Infinity;
  let minLY = Infinity;
  let maxLY = -Infinity;

  const closed = Boolean(customPath?.closed);
  const segCount = closed ? nodes.length : nodes.length - 1;

  for (const n of nodes) {
    const lx = toLocalX(n.x);
    const ly = toLocalY(n.y);
    if (lx < minLX) minLX = lx;
    if (lx > maxLX) maxLX = lx;
    if (ly < minLY) minLY = ly;
    if (ly > maxLY) maxLY = ly;
  }

  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
    const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);
    if (hasOut || hasIn) {
      const xs = cubicExtrema1D(
        toLocalX(a.x),
        toLocalX(hasOut ? a.outX : a.x),
        toLocalX(hasIn ? b.inX : b.x),
        toLocalX(b.x)
      );
      const ys = cubicExtrema1D(
        toLocalY(a.y),
        toLocalY(hasOut ? a.outY : a.y),
        toLocalY(hasIn ? b.inY : b.y),
        toLocalY(b.y)
      );
      xs.forEach((v) => {
        if (v < minLX) minLX = v;
        if (v > maxLX) maxLX = v;
      });
      ys.forEach((v) => {
        if (v < minLY) minLY = v;
        if (v > maxLY) maxLY = v;
      });
    }
  }

  let spanW = maxLX - minLX;
  let spanH = maxLY - minLY;
  if (spanW < 8) {
    const pad = (8 - spanW) / 2;
    minLX -= pad;
    maxLX += pad;
    spanW = 8;
  }
  if (spanH < 8) {
    const pad = (8 - spanH) / 2;
    minLY -= pad;
    maxLY += pad;
    spanH = 8;
  }

  const newW = Math.max(8, Math.round(spanW));
  const newH = Math.max(8, Math.round(spanH));

  let dCenterLX = (minLX + maxLX) / 2;
  let dCenterLY = (minLY + maxLY) / 2;
  if (el.style?.flipX) dCenterLX = -dCenterLX;
  if (el.style?.flipY) dCenterLY = -dCenterLY;

  const rot = Number(el.style?.rotation || 0);
  const rad = (rot * Math.PI) / 180;
  const dCenterCX = dCenterLX * Math.cos(rad) - dCenterLY * Math.sin(rad);
  const dCenterCY = dCenterLX * Math.sin(rad) + dCenterLY * Math.cos(rad);

  const oldCenterX = Number(el.x || 0) + oldW / 2;
  const oldCenterY = Number(el.y || 0) + oldH / 2;
  const newX = Math.round(oldCenterX + dCenterCX - newW / 2);
  const newY = Math.round(oldCenterY + dCenterCY - newH / 2);

  const normX = (nx) => r2(((toLocalX(nx) - minLX) / spanW) * 100);
  const normY = (ny) => r2(((toLocalY(ny) - minLY) / spanH) * 100);

  const renormalizedNodes = nodes.map((n) => {
    const next = {
      id: n.id,
      x: normX(n.x),
      y: normY(n.y),
      type: n.type || 'corner',
    };
    if (Number.isFinite(n.inX) && Number.isFinite(n.inY)) {
      next.inX = normX(n.inX);
      next.inY = normY(n.inY);
    }
    if (Number.isFinite(n.outX) && Number.isFinite(n.outY)) {
      next.outX = normX(n.outX);
      next.outY = normY(n.outY);
    }
    return next;
  });

  return {
    x: newX,
    y: newY,
    w: newW,
    h: newH,
    customPath: {
      ...customPath,
      nodes: renormalizedNodes,
    },
  };
}

function polygonPointsToNodes(pts = []) {
  return pts.map(([x, y]) => ({
    id: makePathNodeId(),
    x: r2(x),
    y: r2(y),
    type: 'corner',
  }));
}

function buildPolygonPtsArray(sides, cx = 50, cy = 50, rx = 46, ry = 46, offsetDeg = -90) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const angle = ((offsetDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)]);
  }
  return pts;
}

function buildStarPtsArray(pointsCount = 5, outerR = 47, innerR = 20, cx = 50, cy = 50) {
  const pts = [];
  const total = pointsCount * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = ((-90 + (360 / total) * i) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  return pts;
}

function buildRoundedRectNodes(w, h, cornerInfo) {
  const minDim = Math.max(1, Math.min(w, h));
  const clampR = (px) => Math.max(0, Math.min(minDim / 2, px));
  const rx = (px) => (clampR(px) / Math.max(1, w)) * 100;
  const ry = (px) => (clampR(px) / Math.max(1, h)) * 100;

  const tlx = rx(cornerInfo.tl);
  const tly = ry(cornerInfo.tl);
  const trx = rx(cornerInfo.tr);
  const try_ = ry(cornerInfo.tr);
  const brx = rx(cornerInfo.br);
  const bry = ry(cornerInfo.br);
  const blx = rx(cornerInfo.bl);
  const bly = ry(cornerInfo.bl);

  if (tlx < 0.2 && trx < 0.2 && brx < 0.2 && blx < 0.2) {
    return polygonPointsToNodes([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]);
  }

  const nodes = [];
  const push = (x, y, extra = {}) =>
    nodes.push({ id: makePathNodeId(), x: r2(x), y: r2(y), type: 'smooth', ...extra });

  // Top edge -> Top-Right corner
  if (tlx > 0.2) {
    push(tlx, 0, { inX: r2(tlx * (1 - KAPPA)), inY: 0 });
  } else {
    nodes.push({ id: makePathNodeId(), x: 0, y: 0, type: 'corner' });
  }

  if (trx > 0.2) {
    push(100 - trx, 0, { outX: r2(100 - trx * (1 - KAPPA)), outY: 0 });
    push(100, try_, { inX: 100, inY: r2(try_ * (1 - KAPPA)) });
  } else {
    nodes.push({ id: makePathNodeId(), x: 100, y: 0, type: 'corner' });
  }

  // Right edge -> Bottom-Right corner
  if (brx > 0.2) {
    push(100, 100 - bry, { outX: 100, outY: r2(100 - bry * (1 - KAPPA)) });
    push(100 - brx, 100, { inX: r2(100 - brx * (1 - KAPPA)), inY: 100 });
  } else {
    nodes.push({ id: makePathNodeId(), x: 100, y: 100, type: 'corner' });
  }

  // Bottom edge -> Bottom-Left corner
  if (blx > 0.2) {
    push(blx, 100, { outX: r2(blx * (1 - KAPPA)), outY: 100 });
    push(0, 100 - bly, { inX: 0, inY: r2(100 - bly * (1 - KAPPA)) });
  } else {
    nodes.push({ id: makePathNodeId(), x: 0, y: 100, type: 'corner' });
  }

  // Left edge -> Top-Left corner
  if (tlx > 0.2) {
    push(0, tly, { outX: 0, outY: r2(tly * (1 - KAPPA)) });
  }

  return nodes;
}

export function convertElementToCustomShape(element) {
  if (!element) return null;
  if (element.shapeKind === 'custom' && element.customPath?.nodes?.length >= 2) {
    return element;
  }

  const s = element.style || {};
  const kind = element.shapeKind || (element.type === 'divider' ? 'line' : 'rect');
  const w = Math.max(16, Number(element.w || 160));
  const h = Math.max(4, Number(element.h || 80));

  let nodes;
  let closed = true;
  let extraStyle = {};

  if (kind === 'line' || element.type === 'divider') {
    closed = false;
    nodes = polygonPointsToNodes([
      [0, 50],
      [100, 50],
    ]);
    const lineColor =
      s.backgroundColor && s.backgroundColor !== 'transparent'
        ? s.backgroundColor
        : s.borderColor || '#64748B';
    extraStyle = {
      fillType: 'none',
      backgroundColor: 'transparent',
      borderColor: lineColor,
      borderWidth: Math.max(2, Math.round(Number(s.borderWidth || h || 3))),
    };
  } else if (kind === 'circle' || kind === 'ellipse' || kind === 'circle-ring') {
    const k = 50 * KAPPA;
    nodes = [
      { id: makePathNodeId(), x: 50, y: 0, type: 'symmetric', inX: r2(50 - k), inY: 0, outX: r2(50 + k), outY: 0 },
      { id: makePathNodeId(), x: 100, y: 50, type: 'symmetric', inX: 100, inY: r2(50 - k), outX: 100, outY: r2(50 + k) },
      { id: makePathNodeId(), x: 50, y: 100, type: 'symmetric', inX: r2(50 + k), inY: 100, outX: r2(50 - k), outY: 100 },
      { id: makePathNodeId(), x: 0, y: 50, type: 'symmetric', inX: 0, inY: r2(50 + k), outX: 0, outY: r2(50 - k) },
    ];
    if (kind === 'circle-ring') {
      extraStyle = {
        borderWidth: Math.max(2, Number(s.borderWidth ?? 6)),
        borderColor: s.borderColor || '#3B1E66',
      };
    }
  } else if (kind === 'curved-line') {
    closed = false;
    nodes = [
      { id: makePathNodeId(), x: 4, y: 78, type: 'smooth', outX: 28, outY: 16 },
      { id: makePathNodeId(), x: 50, y: 50, type: 'symmetric', inX: 36, inY: 50, outX: 64, outY: 50 },
      { id: makePathNodeId(), x: 96, y: 22, type: 'smooth', inX: 72, inY: 84 },
    ];
    extraStyle = {
      fillType: 'none',
      backgroundColor: 'transparent',
      borderColor: s.borderColor || '#6E479E',
      borderWidth: Math.max(2, Number(s.borderWidth || 3)),
    };
  } else if (kind === 'elbow-connector') {
    closed = false;
    nodes = polygonPointsToNodes([
      [4, 20],
      [50, 20],
      [50, 80],
      [96, 80],
    ]);
    extraStyle = {
      fillType: 'none',
      backgroundColor: 'transparent',
      borderColor: s.borderColor || '#6E479E',
      borderWidth: Math.max(2, Number(s.borderWidth || 3)),
    };
  } else if (kind === 'rounded-rect' || kind === 'pill') {
    const resolved = resolveShapeBorderRadius(kind, s);
    const cornerInfo = parseCornerRadius(resolved);
    nodes = buildRoundedRectNodes(w, h, cornerInfo);
  } else if (kind === 'triangle') {
    nodes = polygonPointsToNodes([
      [50, 4],
      [96, 94],
      [4, 94],
    ]);
  } else if (kind === 'diamond') {
    nodes = polygonPointsToNodes([
      [50, 4],
      [96, 50],
      [50, 96],
      [4, 50],
    ]);
  } else if (kind === 'pentagon') {
    nodes = polygonPointsToNodes(buildPolygonPtsArray(5));
  } else if (kind === 'hexagon') {
    nodes = polygonPointsToNodes(buildPolygonPtsArray(6, 50, 50, 46, 46, 0));
  } else if (kind === 'octagon') {
    nodes = polygonPointsToNodes(buildPolygonPtsArray(8, 50, 50, 46, 46, -67.5));
  } else if (kind === 'star') {
    nodes = polygonPointsToNodes(buildStarPtsArray(5, 47, 20));
  } else if (kind === 'seal-burst') {
    nodes = polygonPointsToNodes(buildStarPtsArray(12, 47, 36));
  } else if (kind === 'badge-shield') {
    nodes = [
      { id: makePathNodeId(), x: 10, y: 10, type: 'corner' },
      { id: makePathNodeId(), x: 50, y: 4, type: 'smooth', inX: 32, inY: 10, outX: 68, outY: 10 },
      { id: makePathNodeId(), x: 90, y: 10, type: 'corner' },
      { id: makePathNodeId(), x: 88, y: 54, type: 'smooth', inX: 90, inY: 34, outX: 84, outY: 74 },
      { id: makePathNodeId(), x: 50, y: 96, type: 'corner', inX: 68, inY: 88, outX: 32, outY: 88 },
      { id: makePathNodeId(), x: 12, y: 54, type: 'smooth', inX: 16, inY: 74, outX: 10, outY: 34 },
    ];
  } else if (kind === 'banner-ribbon') {
    nodes = polygonPointsToNodes([
      [2, 16],
      [98, 16],
      [88, 50],
      [98, 84],
      [2, 84],
      [12, 50],
    ]);
  } else if (kind === 'arrow') {
    nodes = polygonPointsToNodes([
      [4, 34],
      [62, 34],
      [62, 12],
      [96, 50],
      [62, 88],
      [62, 66],
      [4, 66],
    ]);
  } else if (kind === 'double-arrow') {
    nodes = polygonPointsToNodes([
      [4, 50],
      [28, 16],
      [28, 36],
      [72, 36],
      [72, 16],
      [96, 50],
      [72, 84],
      [72, 64],
      [28, 64],
      [28, 84],
    ]);
  } else if (kind === 'chevron') {
    nodes = polygonPointsToNodes([
      [4, 10],
      [74, 10],
      [96, 50],
      [74, 90],
      [4, 90],
      [26, 50],
    ]);
  } else if (kind === 'callout-bubble') {
    nodes = polygonPointsToNodes([
      [4, 8],
      [96, 8],
      [96, 78],
      [42, 78],
      [22, 96],
      [26, 78],
      [4, 78],
    ]);
  } else if (kind === 'ribbon-wave') {
    // Convert quadratic wave (0,18) Q(25,0)(50,18) Q(75,36)(100,18) -> (100,82) Q(75,100)(50,82) Q(25,64)(0,82)
    nodes = [
      { id: makePathNodeId(), x: 0, y: 18, type: 'corner', outX: r2((2 / 3) * 25), outY: 6 },
      { id: makePathNodeId(), x: 50, y: 18, type: 'smooth', inX: r2(50 - (2 / 3) * 25), inY: 6, outX: r2(50 + (2 / 3) * 25), outY: 30 },
      { id: makePathNodeId(), x: 100, y: 18, type: 'corner', inX: r2(100 - (2 / 3) * 25), inY: 30 },
      { id: makePathNodeId(), x: 100, y: 82, type: 'corner', outX: r2(100 - (2 / 3) * 25), outY: 94 },
      { id: makePathNodeId(), x: 50, y: 82, type: 'smooth', inX: r2(50 + (2 / 3) * 25), inY: 94, outX: r2(50 - (2 / 3) * 25), outY: 70 },
      { id: makePathNodeId(), x: 0, y: 82, type: 'corner', inX: r2((2 / 3) * 25), inY: 70 },
    ];
  } else if (kind === 'arch') {
    const k = 46 * KAPPA;
    nodes = [
      { id: makePathNodeId(), x: 4, y: 96, type: 'corner' },
      { id: makePathNodeId(), x: 4, y: 50, type: 'corner', outX: 4, outY: r2(50 - k) },
      { id: makePathNodeId(), x: 50, y: 4, type: 'smooth', inX: r2(50 - k), inY: 4, outX: r2(50 + k), outY: 4 },
      { id: makePathNodeId(), x: 96, y: 50, type: 'corner', inX: 96, inY: r2(50 - k) },
      { id: makePathNodeId(), x: 96, y: 96, type: 'corner' },
    ];
  } else if (kind === 'blob-organic') {
    nodes = [
      { id: makePathNodeId(), x: 52, y: 6, type: 'smooth', inX: 30, inY: 5, outX: 76, outY: 7 },
      { id: makePathNodeId(), x: 94, y: 42, type: 'smooth', inX: 95, inY: 20, outX: 93, outY: 64 },
      { id: makePathNodeId(), x: 64, y: 92, type: 'smooth', inX: 84, inY: 84, outX: 42, outY: 98 },
      { id: makePathNodeId(), x: 14, y: 78, type: 'smooth', inX: 28, inY: 94, outX: 4, outY: 62 },
      { id: makePathNodeId(), x: 16, y: 28, type: 'smooth', inX: 5, inY: 44, outX: 30, outY: 10 },
    ];
  } else if (kind === 'blob-pebble') {
    nodes = [
      { id: makePathNodeId(), x: 48, y: 8, type: 'symmetric', inX: 24, inY: 8, outX: 72, outY: 8 },
      { id: makePathNodeId(), x: 94, y: 46, type: 'smooth', inX: 94, inY: 22, outX: 94, outY: 72 },
      { id: makePathNodeId(), x: 54, y: 92, type: 'smooth', inX: 78, inY: 94, outX: 26, outY: 90 },
      { id: makePathNodeId(), x: 6, y: 52, type: 'smooth', inX: 8, inY: 78, outX: 8, outY: 22 },
    ];
  } else if (kind === 'blob-splash') {
    nodes = [
      { id: makePathNodeId(), x: 50, y: 6, type: 'smooth', inX: 34, inY: 6, outX: 66, outY: 6 },
      { id: makePathNodeId(), x: 84, y: 22, type: 'smooth', inX: 76, inY: 10, outX: 96, outY: 32 },
      { id: makePathNodeId(), x: 90, y: 62, type: 'smooth', inX: 98, inY: 48, outX: 82, outY: 78 },
      { id: makePathNodeId(), x: 58, y: 94, type: 'smooth', inX: 74, inY: 92, outX: 42, outY: 96 },
      { id: makePathNodeId(), x: 16, y: 80, type: 'smooth', inX: 28, inY: 94, outX: 6, outY: 66 },
      { id: makePathNodeId(), x: 12, y: 36, type: 'smooth', inX: 4, inY: 50, outX: 22, outY: 16 },
    ];
  } else {
    // rect, rectangle, or fallback box
    nodes = polygonPointsToNodes([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]);
  }

  return {
    type: 'shape',
    shapeKind: 'custom',
    style: {
      ...s,
      borderRadius: '0px',
      ...extraStyle,
    },
    customPath: {
      closed,
      nodes,
      sourceShapeKind: kind,
      initialClosed: closed,
      initialNodes: clonePathNodes(nodes),
    },
  };
}

export function createCustomShapeElement(canvasNodes = [], closed = true, zIndex = 6) {
  if (!canvasNodes || canvasNodes.length < 2) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const segCount = closed ? canvasNodes.length : canvasNodes.length - 1;
  for (const n of canvasNodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }

  for (let i = 0; i < segCount; i++) {
    const a = canvasNodes[i];
    const b = canvasNodes[(i + 1) % canvasNodes.length];
    const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
    const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);
    if (hasOut || hasIn) {
      const xs = cubicExtrema1D(a.x, hasOut ? a.outX : a.x, hasIn ? b.inX : b.x, b.x);
      const ys = cubicExtrema1D(a.y, hasOut ? a.outY : a.y, hasIn ? b.inY : b.y, b.y);
      xs.forEach((v) => {
        if (v < minX) minX = v;
        if (v > maxX) maxX = v;
      });
      ys.forEach((v) => {
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;
      });
    }
  }

  let spanW = maxX - minX;
  let spanH = maxY - minY;
  if (spanW < 12) {
    const pad = (12 - spanW) / 2;
    minX -= pad;
    maxX += pad;
    spanW = 12;
  }
  if (spanH < 12) {
    const pad = (12 - spanH) / 2;
    minY -= pad;
    maxY += pad;
    spanH = 12;
  }

  const normX = (vx) => r2(((vx - minX) / spanW) * 100);
  const normY = (vy) => r2(((vy - minY) / spanH) * 100);

  const normalizedNodes = canvasNodes.map((n) => {
    const next = {
      id: n.id || makePathNodeId(),
      x: normX(n.x),
      y: normY(n.y),
      type: n.type || 'corner',
    };
    if (Number.isFinite(n.inX) && Number.isFinite(n.inY)) {
      next.inX = normX(n.inX);
      next.inY = normY(n.inY);
    }
    if (Number.isFinite(n.outX) && Number.isFinite(n.outY)) {
      next.outX = normX(n.outX);
      next.outY = normY(n.outY);
    }
    return next;
  });

  return {
    type: 'shape',
    semanticRole: 'decoration',
    shapeKind: 'custom',
    x: Math.round(minX),
    y: Math.round(minY),
    w: Math.max(12, Math.round(spanW)),
    h: Math.max(12, Math.round(spanH)),
    zIndex,
    customPath: {
      closed: Boolean(closed),
      nodes: normalizedNodes,
      initialClosed: Boolean(closed),
      initialNodes: clonePathNodes(normalizedNodes),
    },
    style: {
      fillType: closed ? 'solid' : 'none',
      backgroundColor: closed ? '#6E479E' : 'transparent',
      gradientStart: '#6E479E',
      gradientEnd: '#D96497',
      gradientAngle: 90,
      borderRadius: '0px',
      borderColor: closed ? '#3B1E66' : '#6E479E',
      borderWidth: closed ? 0 : 3,
      borderStyle: 'solid',
      opacity: 1,
      rotation: 0,
    },
  };
}

export function detectPredefinedShapeFromPath(customPath) {
  const nodes = customPath?.nodes || [];
  const closed = Boolean(customPath?.closed);
  const hasAnyHandles = nodes.some(
    (n) =>
      Number.isFinite(n.inX) ||
      Number.isFinite(n.inY) ||
      Number.isFinite(n.outX) ||
      Number.isFinite(n.outY)
  );

  if (!closed && nodes.length === 2 && !hasAnyHandles) {
    return { kind: 'line', label: 'Line Divider' };
  }

  if (!closed) return null;

  if (nodes.length === 4 && !hasAnyHandles) {
    // Check if axis-aligned rectangle (0/100 corners)
    const isRect = nodes.every(
      (n) =>
        (Math.abs(n.x) < 4 || Math.abs(n.x - 100) < 4) &&
        (Math.abs(n.y) < 4 || Math.abs(n.y - 100) < 4)
    );
    if (isRect) return { kind: 'rect', label: 'Rectangle' };

    // Check if centered diamond (~(50,0), (100,50), (50,100), (0,50))
    const near = (a, b, tol = 8) => Math.abs(a.x - b[0]) < tol && Math.abs(a.y - b[1]) < tol;
    const diamondTargets = [
      [50, 4],
      [96, 50],
      [50, 96],
      [4, 50],
    ];
    const isDiamond = diamondTargets.every((t) => nodes.some((n) => near(n, t, 9)));
    if (isDiamond) return { kind: 'diamond', label: 'Diamond' };
  }

  if (nodes.length === 3 && !hasAnyHandles) {
    return { kind: 'triangle', label: 'Triangle' };
  }

  if (nodes.length === 4 && nodes.every((n) => n.type === 'smooth' || n.type === 'symmetric')) {
    const near = (a, b, tol = 8) => Math.abs(a.x - b[0]) < tol && Math.abs(a.y - b[1]) < tol;
    const circleTargets = [
      [50, 0],
      [100, 50],
      [50, 100],
      [0, 50],
    ];
    if (circleTargets.every((t) => nodes.some((n) => near(n, t, 8)))) {
      return { kind: 'circle', label: 'Circle / Ellipse' };
    }
  }

  return null;
}

function perpDistToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpSimplify(points, epsilon = 5) {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let idx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDistToSegment(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, idx + 1), epsilon);
    const right = rdpSimplify(points.slice(idx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Simplifies raw freehand stroke points and converts to smooth Catmull-Rom cubic Bezier nodes.
 * @param {Array<{ x: number, y: number }>} rawPoints
 * @param {number} [closeThresholdPx]
 */
export function simplifyAndSmoothFreehandPoints(rawPoints = [], closeThresholdPx = 18) {
  if (!Array.isArray(rawPoints) || rawPoints.length < 2) return null;
  const filtered = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length; i++) {
    const prev = filtered[filtered.length - 1];
    if (Math.hypot(rawPoints[i].x - prev.x, rawPoints[i].y - prev.y) >= 4) {
      filtered.push(rawPoints[i]);
    }
  }
  if (filtered.length < 2) return null;

  const first = filtered[0];
  const last = filtered[filtered.length - 1];
  const shouldClose = filtered.length >= 4 && Math.hypot(last.x - first.x, last.y - first.y) <= closeThresholdPx;
  const working = shouldClose ? filtered.slice(0, -1) : filtered;

  let simplified = rdpSimplify(working, 5.5);
  if (simplified.length < 2) simplified = [first, last];

  const len = simplified.length;
  const tension = 0.22;
  const nodes = simplified.map((pt, i) => {
    const prev = i > 0 ? simplified[i - 1] : shouldClose ? simplified[len - 1] : null;
    const next = i < len - 1 ? simplified[i + 1] : shouldClose ? simplified[0] : null;
    const node = {
      id: makePathNodeId('fh'),
      x: r2(pt.x),
      y: r2(pt.y),
      type: prev && next ? 'smooth' : 'corner',
    };
    if (prev && next) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const dPrev = Math.hypot(pt.x - prev.x, pt.y - prev.y);
      const dNext = Math.hypot(next.x - pt.x, next.y - pt.y);
      const span = Math.hypot(dx, dy) || 1;
      const ux = dx / span;
      const uy = dy / span;
      node.inX = r2(pt.x - ux * dPrev * tension);
      node.inY = r2(pt.y - uy * dPrev * tension);
      node.outX = r2(pt.x + ux * dNext * tension);
      node.outY = r2(pt.y + uy * dNext * tension);
    }
    return node;
  });

  return { nodes, closed: shouldClose };
}
