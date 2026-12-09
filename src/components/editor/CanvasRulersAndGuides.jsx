import React, { useState } from 'react';

function pickTickStep(zoom) {
  if (zoom >= 1.2) return 50;
  if (zoom >= 0.7) return 100;
  return 200;
}

export function CanvasRulersBar({
  pageDims,
  zoom,
  cursorPos,
  guides = [],
  onUpdateGuides,
}) {
  const [draggingGuide, setDraggingGuide] = useState(null);
  const wPx = Math.round(pageDims.w * zoom);
  const hPx = Math.round(pageDims.h * zoom);
  const majorStep = pickTickStep(zoom);
  const minorStep = majorStep / 5;

  const xTicks = [];
  for (let x = 0; x <= pageDims.w; x += minorStep) {
    xTicks.push({ pos: x, isMajor: x % majorStep === 0 });
  }
  const yTicks = [];
  for (let y = 0; y <= pageDims.h; y += minorStep) {
    yTicks.push({ pos: y, isMajor: y % majorStep === 0 });
  }

  const startCreateGuide = (axis, e) => {
    e.preventDefault();
    e.stopPropagation();
    const rulerRect = e.currentTarget.getBoundingClientRect();
    const id = `guide-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const initialPos =
      axis === 'y'
        ? Math.max(0, Math.min(pageDims.h, Math.round((e.clientY - rulerRect.bottom) / zoom)))
        : Math.max(0, Math.min(pageDims.w, Math.round((e.clientX - rulerRect.right) / zoom)));

    let latestGuides = [...(guides || []), { id, axis, position: Math.max(0, initialPos) }];
    setDraggingGuide({ id, axis, position: Math.max(0, initialPos) });
    onUpdateGuides?.(latestGuides, true);

    const onMove = (mv) => {
      const nextPos =
        axis === 'y'
          ? Math.max(0, Math.min(pageDims.h, Math.round((mv.clientY - rulerRect.bottom) / zoom)))
          : Math.max(0, Math.min(pageDims.w, Math.round((mv.clientX - rulerRect.right) / zoom)));
      setDraggingGuide({ id, axis, position: nextPos });
      latestGuides = (guides || []).filter((g) => g.id !== id).concat({ id, axis, position: nextPos });
      onUpdateGuides?.(latestGuides, false);
    };

    const onUp = (up) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDraggingGuide(null);
      const finalPos =
        axis === 'y'
          ? Math.round((up.clientY - rulerRect.bottom) / zoom)
          : Math.round((up.clientX - rulerRect.right) / zoom);
      // If released back inside the ruler bar, discard the newly dragged guide
      if (finalPos < 0) {
        onUpdateGuides?.((guides || []).filter((g) => g.id !== id), false);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <>
      {/* Top-Left Corner Junction */}
      <div
        title="Click to clear all guides"
        onClick={() => {
          if (guides?.length) onUpdateGuides?.([], true);
        }}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 20,
          height: 20,
          backgroundColor: '#F8FAFC',
          borderRight: '1px solid #CBD5E1',
          borderBottom: '1px solid #CBD5E1',
          zIndex: 25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 8,
          color: '#64748B',
          cursor: guides?.length ? 'pointer' : 'default',
          userSelect: 'none',
        }}
      >
        px
      </div>

      {/* Horizontal Top Ruler (drag down to create horizontal Y guide) */}
      <div
        onPointerDown={(e) => startCreateGuide('y', e)}
        title="Drag down to add horizontal guide"
        style={{
          position: 'absolute',
          top: 0,
          left: 20,
          width: `${wPx}px`,
          height: 20,
          backgroundColor: '#F8FAFC',
          borderBottom: '1px solid #CBD5E1',
          zIndex: 24,
          overflow: 'hidden',
          cursor: 'ns-resize',
          userSelect: 'none',
        }}
      >
        {xTicks.map((t) => (
          <div
            key={`xr-${t.pos}`}
            style={{
              position: 'absolute',
              left: `${t.pos * zoom}px`,
              bottom: 0,
              height: t.isMajor ? 10 : 5,
              borderLeft: `1px solid ${t.isMajor ? '#94A3B8' : '#CBD5E1'}`,
            }}
          >
            {t.isMajor && (
              <span
                className="font-mono-tabular"
                style={{
                  position: 'absolute',
                  top: -9,
                  left: 3,
                  fontSize: 9,
                  color: '#475569',
                  lineHeight: 1,
                }}
              >
                {t.pos}
              </span>
            )}
          </div>
        ))}
        {cursorPos && cursorPos.x >= 0 && cursorPos.x <= pageDims.w && (
          <div
            style={{
              position: 'absolute',
              left: `${cursorPos.x * zoom}px`,
              top: 0,
              bottom: 0,
              width: 1.5,
              backgroundColor: '#5B3B8C',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {/* Vertical Left Ruler (drag right to create vertical X guide) */}
      <div
        onPointerDown={(e) => startCreateGuide('x', e)}
        title="Drag right to add vertical guide"
        style={{
          position: 'absolute',
          top: 20,
          left: 0,
          width: 20,
          height: `${hPx}px`,
          backgroundColor: '#F8FAFC',
          borderRight: '1px solid #CBD5E1',
          zIndex: 24,
          overflow: 'hidden',
          cursor: 'ew-resize',
          userSelect: 'none',
        }}
      >
        {yTicks.map((t) => (
          <div
            key={`yr-${t.pos}`}
            style={{
              position: 'absolute',
              top: `${t.pos * zoom}px`,
              right: 0,
              width: t.isMajor ? 10 : 5,
              borderTop: `1px solid ${t.isMajor ? '#94A3B8' : '#CBD5E1'}`,
            }}
          >
            {t.isMajor && (
              <span
                className="font-mono-tabular"
                style={{
                  position: 'absolute',
                  left: -17,
                  top: 2,
                  fontSize: 8.5,
                  color: '#475569',
                  writingMode: 'vertical-rl',
                  transform: 'rotate(180deg)',
                  lineHeight: 1,
                }}
              >
                {t.pos}
              </span>
            )}
          </div>
        ))}
        {cursorPos && cursorPos.y >= 0 && cursorPos.y <= pageDims.h && (
          <div
            style={{
              position: 'absolute',
              top: `${cursorPos.y * zoom}px`,
              left: 0,
              right: 0,
              height: 1.5,
              backgroundColor: '#5B3B8C',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {draggingGuide && (
        <div
          className="font-mono-tabular shadow-sm"
          style={{
            position: 'absolute',
            top: 24,
            left: 26,
            zIndex: 40,
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            fontSize: 10,
            padding: '2px 6px',
            borderRadius: 4,
            pointerEvents: 'none',
          }}
        >
          {draggingGuide.axis === 'x' ? 'X' : 'Y'}: {draggingGuide.position}px
        </div>
      )}
    </>
  );
}

export function CanvasGuideLinesOverlay({
  guides = [],
  pageDims,
  zoom,
  onUpdateGuides,
}) {
  if (!guides || guides.length === 0) return null;

  const startMoveExistingGuide = (guide, e) => {
    e.preventDefault();
    e.stopPropagation();
    const startClient = guide.axis === 'x' ? e.clientX : e.clientY;
    const origPos = Number(guide.position || 0);
    let captured = false;

    const onMove = (mv) => {
      const delta = ((guide.axis === 'x' ? mv.clientX : mv.clientY) - startClient) / zoom;
      if (!captured && Math.abs(delta) > 1) {
        captured = true;
      }
      const maxLim = guide.axis === 'x' ? pageDims.w : pageDims.h;
      const nextPos = Math.round(Math.max(-20, Math.min(maxLim + 20, origPos + delta)));
      const nextGuides = guides.map((g) => (g.id === guide.id ? { ...g, position: nextPos } : g));
      onUpdateGuides?.(nextGuides, false);
    };

    const onUp = (up) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const delta = ((guide.axis === 'x' ? up.clientX : up.clientY) - startClient) / zoom;
      const maxLim = guide.axis === 'x' ? pageDims.w : pageDims.h;
      const finalPos = Math.round(origPos + delta);
      if (finalPos < 0 || finalPos > maxLim) {
        onUpdateGuides?.(guides.filter((g) => g.id !== guide.id), true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <>
      {guides.map((g) => {
        const isX = g.axis === 'x';
        return (
          <div
            key={g.id}
            onPointerDown={(e) => startMoveExistingGuide(g, e)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onUpdateGuides?.(guides.filter((item) => item.id !== g.id), true);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onUpdateGuides?.(guides.filter((item) => item.id !== g.id), true);
            }}
            title="Drag to move guide · Double-click or right-click to remove"
            style={
              isX
                ? {
                    position: 'absolute',
                    left: `${g.position}px`,
                    top: 0,
                    bottom: 0,
                    width: '5px',
                    marginLeft: '-2px',
                    cursor: 'ew-resize',
                    zIndex: 980,
                    display: 'flex',
                    justifyContent: 'center',
                  }
                : {
                    position: 'absolute',
                    top: `${g.position}px`,
                    left: 0,
                    right: 0,
                    height: '5px',
                    marginTop: '-2px',
                    cursor: 'ns-resize',
                    zIndex: 980,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                  }
            }
          >
            <div
              style={
                isX
                  ? { width: '1px', height: '100%', backgroundColor: '#06B6D4' }
                  : { height: '1px', width: '100%', backgroundColor: '#06B6D4' }
              }
            />
          </div>
        );
      })}
    </>
  );
}
