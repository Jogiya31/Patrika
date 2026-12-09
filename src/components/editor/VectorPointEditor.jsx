import React, { useRef } from 'react';
import {
  buildSegmentSvgD,
  clientDeltaToLocalNormalizedDelta,
  clonePathNodes,
  convertNodesToCorner,
  convertNodesToSmooth,
  convertNodesToSymmetric,
  evaluateSegmentPoint,
  findClosestSegmentT,
  insertPointOnSegment,
  refitCustomShapeBounds,
} from '../../shared/customShapeHelpers';

export default function VectorPointEditor({
  element,
  zoom = 1,
  pointToolMode = 'edit',
  selectedPointIds = [],
  selectedSegmentIndex = null,
  onChangeSelection,
  onUpdateElement,
  onCaptureSnapshot,
  onFinishEditingPoints,
}) {
  const overlayRef = useRef(null);
  const latestElRef = useRef(element);
  latestElRef.current = element;

  const customPath = element?.customPath;
  const nodes = customPath?.nodes || [];
  const closed = Boolean(customPath?.closed);
  const w = Math.max(1, Number(element?.w || 100));
  const h = Math.max(1, Number(element?.h || 100));
  const flipX = Boolean(element?.style?.flipX);
  const flipY = Boolean(element?.style?.flipY);

  const toPxX = (nx) => ((flipX ? 100 - nx : nx) / 100) * w;
  const toPxY = (ny) => ((flipY ? 100 - ny : ny) / 100) * h;

  const clientToLocalNorm = (clientX, clientY, elRefObj) => {
    if (!overlayRef.current) return { nx: 50, ny: 50 };
    const rect = overlayRef.current.getBoundingClientRect();
    const cxScreen = rect.left + rect.width / 2;
    const cyScreen = rect.top + rect.height / 2;
    const dxCanvas = (clientX - cxScreen) / zoom;
    const dyCanvas = (clientY - cyScreen) / zoom;
    const { dnx, dny } = clientDeltaToLocalNormalizedDelta(dxCanvas, dyCanvas, elRefObj);
    return { nx: 50 + dnx, ny: 50 + dny };
  };

  const commitPathLive = (nextCustomPath, recordHistory = false) => {
    onUpdateElement(element.id, { customPath: nextCustomPath }, recordHistory);
  };

  const commitRefitted = (nextCustomPath) => {
    const refitted = refitCustomShapeBounds(latestElRef.current, nextCustomPath);
    onUpdateElement(element.id, refitted, false);
  };

  const startNodeDrag = (e, nodeId) => {
    e.stopPropagation();
    e.preventDefault();

    if (e.shiftKey) {
      const exists = selectedPointIds.includes(nodeId);
      const nextIds = exists
        ? selectedPointIds.filter((id) => id !== nodeId)
        : [...selectedPointIds, nodeId];
      onChangeSelection?.(nextIds, null);
      return;
    }

    const activeIds = selectedPointIds.includes(nodeId) ? selectedPointIds : [nodeId];
    onChangeSelection?.(activeIds, null);

    const startX = e.clientX;
    const startY = e.clientY;
    const baseEl = latestElRef.current;
    const basePath = baseEl.customPath;
    const baseNodes = clonePathNodes(basePath?.nodes || []);
    const activeSet = new Set(activeIds);
    let snapshotCaptured = false;
    let latestPath = basePath;

    const handleMove = (mv) => {
      const dxCanvas = (mv.clientX - startX) / zoom;
      const dyCanvas = (mv.clientY - startY) / zoom;
      if (!snapshotCaptured && (Math.abs(mv.clientX - startX) > 2 || Math.abs(mv.clientY - startY) > 2)) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      if (!snapshotCaptured) return;

      const { dnx, dny } = clientDeltaToLocalNormalizedDelta(dxCanvas, dyCanvas, baseEl);
      const nextNodes = baseNodes.map((n) => {
        if (!activeSet.has(n.id)) return n;
        const updated = {
          ...n,
          x: Math.round((n.x + dnx) * 100) / 100,
          y: Math.round((n.y + dny) * 100) / 100,
        };
        if (Number.isFinite(n.inX) && Number.isFinite(n.inY)) {
          updated.inX = Math.round((n.inX + dnx) * 100) / 100;
          updated.inY = Math.round((n.inY + dny) * 100) / 100;
        }
        if (Number.isFinite(n.outX) && Number.isFinite(n.outY)) {
          updated.outX = Math.round((n.outX + dnx) * 100) / 100;
          updated.outY = Math.round((n.outY + dny) * 100) / 100;
        }
        return updated;
      });

      latestPath = { ...basePath, nodes: nextNodes };
      commitPathLive(latestPath, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (snapshotCaptured) {
        commitRefitted(latestPath);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const startHandleDrag = (e, nodeId, handleKind) => {
    e.stopPropagation();
    e.preventDefault();
    onChangeSelection?.([nodeId], null);

    const startX = e.clientX;
    const startY = e.clientY;
    const baseEl = latestElRef.current;
    const basePath = baseEl.customPath;
    const baseNodes = clonePathNodes(basePath?.nodes || []);
    const targetNode = baseNodes.find((n) => n.id === nodeId);
    if (!targetNode) return;

    const origHx = handleKind === 'in' ? targetNode.inX : targetNode.outX;
    const origHy = handleKind === 'in' ? targetNode.inY : targetNode.outY;
    const oppHx = handleKind === 'in' ? targetNode.outX : targetNode.inX;
    const oppHy = handleKind === 'in' ? targetNode.outY : targetNode.inY;
    const origOppLen =
      Number.isFinite(oppHx) && Number.isFinite(oppHy)
        ? Math.hypot(oppHx - targetNode.x, oppHy - targetNode.y)
        : 0;

    let snapshotCaptured = false;
    let latestPath = basePath;

    const handleMove = (mv) => {
      const dxCanvas = (mv.clientX - startX) / zoom;
      const dyCanvas = (mv.clientY - startY) / zoom;
      if (!snapshotCaptured && (Math.abs(mv.clientX - startX) > 1.5 || Math.abs(mv.clientY - startY) > 1.5)) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      if (!snapshotCaptured) return;

      const { dnx, dny } = clientDeltaToLocalNormalizedDelta(dxCanvas, dyCanvas, baseEl);
      const nextHx = Math.round(((origHx ?? targetNode.x) + dnx) * 100) / 100;
      const nextHy = Math.round(((origHy ?? targetNode.y) + dny) * 100) / 100;

      const nextNodes = baseNodes.map((n) => {
        if (n.id !== nodeId) return n;
        const next = { ...n };
        if (handleKind === 'in') {
          next.inX = nextHx;
          next.inY = nextHy;
        } else {
          next.outX = nextHx;
          next.outY = nextHy;
        }

        if (mv.altKey) {
          next.type = 'corner';
        } else if (next.type === 'smooth' || next.type === 'symmetric') {
          const vx = nextHx - next.x;
          const vy = nextHy - next.y;
          const vLen = Math.hypot(vx, vy);
          if (vLen > 0.01) {
            const oppLen = next.type === 'symmetric' ? vLen : origOppLen > 0.5 ? origOppLen : vLen;
            const mirroredX = Math.round((next.x - (vx / vLen) * oppLen) * 100) / 100;
            const mirroredY = Math.round((next.y - (vy / vLen) * oppLen) * 100) / 100;
            if (handleKind === 'in' && Number.isFinite(oppHx)) {
              next.outX = mirroredX;
              next.outY = mirroredY;
            } else if (handleKind === 'out' && Number.isFinite(oppHx)) {
              next.inX = mirroredX;
              next.inY = mirroredY;
            }
          }
        }
        return next;
      });

      latestPath = { ...basePath, nodes: nextNodes };
      commitPathLive(latestPath, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (snapshotCaptured) {
        commitRefitted(latestPath);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const startSegmentInteraction = (e, segIdx, forceCurveBend = false) => {
    e.stopPropagation();
    e.preventDefault();

    const baseEl = latestElRef.current;
    const basePath = baseEl.customPath;
    const clickLocal = clientToLocalNorm(e.clientX, e.clientY, baseEl);

    if (pointToolMode === 'add' && !forceCurveBend) {
      const { t } = findClosestSegmentT(basePath, clickLocal.nx, clickLocal.ny);
      const res = insertPointOnSegment(basePath, segIdx, t);
      if (res.insertedId) {
        onCaptureSnapshot?.();
        commitRefitted(res.customPath);
        onChangeSelection?.([res.insertedId], null);
      }
      return;
    }

    onChangeSelection?.([], segIdx);

    const startX = e.clientX;
    const startY = e.clientY;
    const baseNodes = clonePathNodes(basePath?.nodes || []);
    const aIdx = segIdx;
    const bIdx = (segIdx + 1) % baseNodes.length;
    const baseA = baseNodes[aIdx];
    const baseB = baseNodes[bIdx];
    if (!baseA || !baseB) return;

    const origOutX = Number.isFinite(baseA.outX)
      ? baseA.outX
      : baseA.x + (baseB.x - baseA.x) * 0.33;
    const origOutY = Number.isFinite(baseA.outY)
      ? baseA.outY
      : baseA.y + (baseB.y - baseA.y) * 0.33;
    const origInX = Number.isFinite(baseB.inX)
      ? baseB.inX
      : baseA.x + (baseB.x - baseA.x) * 0.67;
    const origInY = Number.isFinite(baseB.inY)
      ? baseB.inY
      : baseA.y + (baseB.y - baseA.y) * 0.67;

    let snapshotCaptured = false;
    let latestPath = basePath;

    const handleMove = (mv) => {
      const distPx = Math.hypot(mv.clientX - startX, mv.clientY - startY);
      if (!snapshotCaptured && distPx >= 3) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      if (!snapshotCaptured) return;

      const dxCanvas = (mv.clientX - startX) / zoom;
      const dyCanvas = (mv.clientY - startY) / zoom;
      const { dnx, dny } = clientDeltaToLocalNormalizedDelta(dxCanvas, dyCanvas, baseEl);

      const bendMode = forceCurveBend || mv.altKey;
      const nextNodes = clonePathNodes(baseNodes);

      if (bendMode) {
        // Shift both control points by 4/3 * delta so the cubic Bezier midpoint tracks the cursor 1:1
        const factor = 4 / 3;
        nextNodes[aIdx].outX = Math.round((origOutX + dnx * factor) * 100) / 100;
        nextNodes[aIdx].outY = Math.round((origOutY + dny * factor) * 100) / 100;
        nextNodes[bIdx].inX = Math.round((origInX + dnx * factor) * 100) / 100;
        nextNodes[bIdx].inY = Math.round((origInY + dny * factor) * 100) / 100;
      } else {
        // Translate the whole edge (both endpoint anchors + their attached handles)
        for (const idx of [aIdx, bIdx]) {
          const orig = baseNodes[idx];
          const n = nextNodes[idx];
          n.x = Math.round((orig.x + dnx) * 100) / 100;
          n.y = Math.round((orig.y + dny) * 100) / 100;
          if (Number.isFinite(orig.inX) && Number.isFinite(orig.inY)) {
            n.inX = Math.round((orig.inX + dnx) * 100) / 100;
            n.inY = Math.round((orig.inY + dny) * 100) / 100;
          }
          if (Number.isFinite(orig.outX) && Number.isFinite(orig.outY)) {
            n.outX = Math.round((orig.outX + dnx) * 100) / 100;
            n.outY = Math.round((orig.outY + dny) * 100) / 100;
          }
        }
      }

      latestPath = { ...basePath, nodes: nextNodes };
      commitPathLive(latestPath, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (snapshotCaptured) {
        commitRefitted(latestPath);
      } else if (!forceCurveBend) {
        // Click on edge without dragging -> insert new anchor point at clicked location
        const { t } = findClosestSegmentT(basePath, clickLocal.nx, clickLocal.ny);
        const res = insertPointOnSegment(basePath, segIdx, t);
        if (res.insertedId) {
          onCaptureSnapshot?.();
          commitRefitted(res.customPath);
          onChangeSelection?.([res.insertedId], null);
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const toggleNodeType = (e, node) => {
    e.stopPropagation();
    e.preventDefault();
    onCaptureSnapshot?.();
    const idSet = new Set([node.id]);
    const nextPath =
      node.type === 'corner'
        ? convertNodesToSmooth(customPath, idSet)
        : node.type === 'smooth'
        ? convertNodesToSymmetric(customPath, idSet)
        : convertNodesToCorner(customPath, idSet);
    commitRefitted(nextPath);
    onChangeSelection?.([node.id], null);
  };

  const segCount = closed ? nodes.length : Math.max(0, nodes.length - 1);
  const selectedSet = new Set(selectedPointIds);
  const anchorR = 4.5 / zoom;
  const handleR = 3.5 / zoom;
  const strokeThin = 1.25 / zoom;

  return (
    <div
      ref={overlayRef}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 120,
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'visible',
          pointerEvents: 'none',
        }}
      >
        {/* Interactive Segments */}
        {Array.from({ length: segCount }).map((_, segIdx) => {
          const a = nodes[segIdx];
          const b = nodes[(segIdx + 1) % nodes.length];
          if (!a || !b) return null;
          const ax = toPxX(a.x);
          const ay = toPxY(a.y);
          const bx = toPxX(b.x);
          const by = toPxY(b.y);
          const hasOut = Number.isFinite(a.outX) && Number.isFinite(a.outY);
          const hasIn = Number.isFinite(b.inX) && Number.isFinite(b.inY);
          const segD =
            !hasOut && !hasIn
              ? `M ${ax},${ay} L ${bx},${by}`
              : `M ${ax},${ay} C ${toPxX(hasOut ? a.outX : a.x)},${toPxY(hasOut ? a.outY : a.y)} ${toPxX(hasIn ? b.inX : b.x)},${toPxY(hasIn ? b.inY : b.y)} ${bx},${by}`;

          const mid = evaluateSegmentPoint(a, b, 0.5);
          const mx = toPxX(mid.x);
          const my = toPxY(mid.y);
          const isSegSelected = selectedSegmentIndex === segIdx;

          return (
            <g key={`seg-${segIdx}`}>
              {/* Visible crisp path outline */}
              <path
                d={segD}
                fill="none"
                stroke={isSegSelected ? '#EC4899' : '#5B3B8C'}
                strokeWidth={isSegSelected ? 2.2 / zoom : 1.4 / zoom}
                style={{ pointerEvents: 'none' }}
              />
              {/* Wide hit target for clicking to add point or dragging edge */}
              <path
                d={segD}
                fill="none"
                stroke="transparent"
                strokeWidth={12 / zoom}
                style={{
                  pointerEvents: 'stroke',
                  cursor: pointToolMode === 'add' ? 'copy' : 'grab',
                }}
                onPointerDown={(e) => startSegmentInteraction(e, segIdx, false)}
              >
                <title>
                  {pointToolMode === 'add'
                    ? 'Click edge to insert anchor point'
                    : 'Click to add point · Drag edge to move · Alt+Drag to curve'}
                </title>
              </path>
              {/* Midpoint bend handle */}
              <circle
                cx={mx}
                cy={my}
                r={3.2 / zoom}
                fill={isSegSelected ? '#EC4899' : '#FFFFFF'}
                stroke={isSegSelected ? '#FFFFFF' : '#5B3B8C'}
                strokeWidth={1.1 / zoom}
                style={{ pointerEvents: 'all', cursor: 'crosshair' }}
                onPointerDown={(e) => startSegmentInteraction(e, segIdx, true)}
              >
                <title>Drag midpoint to bend edge into a curve</title>
              </circle>
            </g>
          );
        })}

        {/* Bezier Control Handles */}
        {nodes.map((node) => {
          const showHandles =
            selectedSet.has(node.id) ||
            node.type === 'smooth' ||
            node.type === 'symmetric' ||
            Number.isFinite(node.inX) ||
            Number.isFinite(node.outX);
          if (!showHandles) return null;

          const nx = toPxX(node.x);
          const ny = toPxY(node.y);
          const hasIn = Number.isFinite(node.inX) && Number.isFinite(node.inY);
          const hasOut = Number.isFinite(node.outX) && Number.isFinite(node.outY);

          return (
            <g key={`handles-${node.id}`}>
              {hasIn && (
                <>
                  <line
                    x1={nx}
                    y1={ny}
                    x2={toPxX(node.inX)}
                    y2={toPxY(node.inY)}
                    stroke="#7C3AED"
                    strokeWidth={strokeThin}
                    strokeDasharray={`${3 / zoom} ${2 / zoom}`}
                    style={{ pointerEvents: 'none' }}
                  />
                  <circle
                    cx={toPxX(node.inX)}
                    cy={toPxY(node.inY)}
                    r={handleR}
                    fill="#FFFFFF"
                    stroke="#7C3AED"
                    strokeWidth={strokeThin}
                    style={{ pointerEvents: 'all', cursor: 'pointer' }}
                    onPointerDown={(e) => startHandleDrag(e, node.id, 'in')}
                  >
                    <title>Drag Bezier handle (hold Alt to break symmetry)</title>
                  </circle>
                </>
              )}
              {hasOut && (
                <>
                  <line
                    x1={nx}
                    y1={ny}
                    x2={toPxX(node.outX)}
                    y2={toPxY(node.outY)}
                    stroke="#7C3AED"
                    strokeWidth={strokeThin}
                    strokeDasharray={`${3 / zoom} ${2 / zoom}`}
                    style={{ pointerEvents: 'none' }}
                  />
                  <circle
                    cx={toPxX(node.outX)}
                    cy={toPxY(node.outY)}
                    r={handleR}
                    fill="#FFFFFF"
                    stroke="#7C3AED"
                    strokeWidth={strokeThin}
                    style={{ pointerEvents: 'all', cursor: 'pointer' }}
                    onPointerDown={(e) => startHandleDrag(e, node.id, 'out')}
                  >
                    <title>Drag Bezier handle (hold Alt to break symmetry)</title>
                  </circle>
                </>
              )}
            </g>
          );
        })}

        {/* Anchor Points */}
        {nodes.map((node, idx) => {
          const px = toPxX(node.x);
          const py = toPxY(node.y);
          const isSel = selectedSet.has(node.id);
          const isSymmetric = node.type === 'symmetric';
          const isSmooth = node.type === 'smooth' || isSymmetric;

          if (isSmooth) {
            return (
              <circle
                key={node.id}
                cx={px}
                cy={py}
                r={anchorR}
                fill={isSel ? (isSymmetric ? '#0D9488' : '#5B3B8C') : '#FFFFFF'}
                stroke={isSel ? '#FFFFFF' : isSymmetric ? '#0D9488' : '#5B3B8C'}
                strokeWidth={1.6 / zoom}
                style={{ pointerEvents: 'all', cursor: 'move' }}
                onPointerDown={(e) => startNodeDrag(e, node.id)}
                onDoubleClick={(e) => toggleNodeType(e, node)}
              >
                <title>
                  {`Anchor #${idx + 1} (${isSymmetric ? 'Symmetric' : 'Smooth'}) · Drag to move · Shift+Click multi-select · Double-click to cycle type`}
                </title>
              </circle>
            );
          }

          return (
            <rect
              key={node.id}
              x={px - anchorR}
              y={py - anchorR}
              width={anchorR * 2}
              height={anchorR * 2}
              rx={1 / zoom}
              fill={isSel ? '#5B3B8C' : '#FFFFFF'}
              stroke={isSel ? '#FFFFFF' : '#5B3B8C'}
              strokeWidth={1.6 / zoom}
              style={{ pointerEvents: 'all', cursor: 'move' }}
              onPointerDown={(e) => startNodeDrag(e, node.id)}
              onDoubleClick={(e) => toggleNodeType(e, node)}
            >
              <title>{`Anchor #${idx + 1} (Corner) · Drag to move · Shift+Click multi-select · Double-click to cycle type`}</title>
            </rect>
          );
        })}
      </svg>

      {/* Bottom Editing Hint Pill */}
      <div
        style={{
          position: 'absolute',
          bottom: '-22px',
          left: 0,
          fontSize: '10px',
          backgroundColor: '#5B3B8C',
          color: '#FFFFFF',
          padding: '1px 7px',
          borderRadius: '4px',
          whiteSpace: 'nowrap',
          pointerEvents: 'auto',
          zIndex: 130,
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <span>
          Editing points · Drag point/edge · Click edge to add · Drag midpoint to curve
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFinishEditingPoints?.();
          }}
          style={{
            background: 'rgba(255,255,255,0.2)',
            border: 'none',
            color: '#fff',
            borderRadius: '3px',
            padding: '0 5px',
            fontSize: '10px',
            cursor: 'pointer',
          }}
        >
          Done
        </button>
      </div>
    </div>
  );
}
