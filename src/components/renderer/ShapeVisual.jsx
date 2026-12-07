import React, { useId } from 'react';
import {
  buildRoundedPolygonPath,
  parseCornerRadius,
  resolveBackdropCss,
  resolveEffectsCss,
  resolveShapeBorderRadius,
} from '../../shared/styleHelpers';

function buildPolygonPtsArray(sides, cx = 50, cy = 50, rx = 46, ry = 46, offsetDeg = -90) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const angle = ((offsetDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push([Number((cx + rx * Math.cos(angle)).toFixed(2)), Number((cy + ry * Math.sin(angle)).toFixed(2))]);
  }
  return pts;
}

function buildStarPtsArray(pointsCount = 5, outerR = 46, innerR = 20, cx = 50, cy = 50) {
  const pts = [];
  const total = pointsCount * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = ((-90 + (360 / total) * i) * Math.PI) / 180;
    pts.push([Number((cx + r * Math.cos(angle)).toFixed(2)), Number((cy + r * Math.sin(angle)).toFixed(2))]);
  }
  return pts;
}

function getStrokeDash(borderStyle, strokeW) {
  if (borderStyle === 'dashed') return `${Math.max(4, strokeW * 2.5)} ${Math.max(3, strokeW * 1.6)}`;
  if (borderStyle === 'dotted') return `${Math.max(1.5, strokeW)} ${Math.max(3, strokeW * 1.6)}`;
  return undefined;
}

export function ShapeVisual({ element }) {
  const rawId = useId();
  const gradId = `shape-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dotId = `shape-dot-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const s = element.style || {};
  const kind = element.shapeKind || (element.type === 'divider' ? 'line' : 'rect');

  const flipTransform =
    s.flipX || s.flipY ? `scale(${s.flipX ? -1 : 1}, ${s.flipY ? -1 : 1})` : undefined;
  const effects = resolveEffectsCss(s);
  const opacity = s.opacity ?? 1;
  const blendMode = s.mixBlendMode && s.mixBlendMode !== 'normal' ? s.mixBlendMode : undefined;

  const isGradient =
    s.fillType === 'gradient' || (!s.fillType && Boolean(s.backgroundGradient));
  const isNone = s.fillType === 'none' || s.backgroundColor === 'transparent';
  const fillColor = isNone ? 'none' : s.backgroundColor || '#6E479E';
  const gradStart = s.gradientStart || '#6E479E';
  const gradEnd = s.gradientEnd || '#D96497';
  const gradAngle = Number(s.gradientAngle ?? 90);
  const svgFill = isGradient ? `url(#${gradId})` : fillColor;
  const backdropCss = resolveBackdropCss(s);
  const padPx = Number(s.padding ?? 0);

  const strokeWidth = Number(s.borderWidth ?? (kind === 'circle-ring' ? 6 : 0));
  const strokeColor = s.borderColor || '#3B1E66';
  const strokeStyle = s.borderStyle || 'solid';
  const strokeDash = getStrokeDash(strokeStyle, Math.max(1, strokeWidth));
  const resolvedRadius = resolveShapeBorderRadius(kind, s);
  const parsedCorner = parseCornerRadius(resolvedRadius);
  const cornerPx = Math.max(parsedCorner.tl, parsedCorner.tr, parsedCorner.br, parsedCorner.bl);

  // Diagonal stripes & dot grid patterns (supports backdrop, borderRadius, border, shadow, blur, blendMode)
  if (kind === 'diagonal-stripes-teal' || kind === 'diagonal-stripes-gray') {
    const defaultCol = kind === 'diagonal-stripes-teal' ? '#B9E5E3' : '#CBD5E1';
    const stripeColor =
      s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : defaultCol;
    const stripeWidth = kind === 'diagonal-stripes-teal' ? 6 : 5;
    const stripeGap = kind === 'diagonal-stripes-teal' ? 15 : 14;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          opacity,
          transform: flipTransform,
          mixBlendMode: blendMode,
          background: backdropCss,
          padding: padPx ? `${padPx}px` : undefined,
          borderRadius: resolvedRadius,
          border: strokeWidth ? `${strokeWidth}px ${strokeStyle} ${strokeColor}` : undefined,
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundImage: isNone
              ? undefined
              : `repeating-linear-gradient(-38deg, ${stripeColor} 0px, ${stripeColor} ${stripeWidth}px, transparent ${stripeWidth}px, transparent ${stripeGap}px)`,
          }}
        />
      </div>
    );
  }

  if (kind === 'dot-grid') {
    const dotColor = s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : '#6E479E';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          opacity,
          transform: flipTransform,
          mixBlendMode: blendMode,
          background: backdropCss,
          padding: padPx ? `${padPx}px` : undefined,
          borderRadius: resolvedRadius,
          border: strokeWidth ? `${strokeWidth}px ${strokeStyle} ${strokeColor}` : undefined,
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {!isNone && (
          <svg width="100%" height="100%" style={{ display: 'block' }}>
            <defs>
              <pattern id={dotId} width="14" height="14" patternUnits="userSpaceOnUse">
                <circle cx="4" cy="4" r="2.2" fill={dotColor} />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${dotId})`} />
          </svg>
        )}
      </div>
    );
  }

  // Straight line / divider
  if (kind === 'line' || element.type === 'divider') {
    const lineColor = s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : strokeColor;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          opacity,
          transform: flipTransform,
          mixBlendMode: blendMode,
          filter: effects.layerBlurFilter,
        }}
      >
        {strokeStyle === 'solid' ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              minHeight: '2px',
              background:
                s.fillType === 'gradient'
                  ? `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd})`
                  : lineColor,
              borderRadius: resolvedRadius,
              boxShadow: effects.boxShadow,
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: 0,
              borderTop: `${Math.max(2, element.h || 2)}px ${strokeStyle} ${lineColor}`,
              boxShadow: effects.boxShadow,
            }}
          />
        )}
      </div>
    );
  }

  // Basic CSS box shapes (Rectangle, Rounded Rect, Pill, Circle)
  if (kind === 'rect' || kind === 'rectangle' || kind === 'rounded-rect' || kind === 'pill' || kind === 'circle') {
    const bgCss = isNone
      ? 'transparent'
      : isGradient
      ? s.backgroundGradient || `linear-gradient(${gradAngle}deg, ${gradStart} 0%, ${gradEnd} 100%)`
      : fillColor;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: bgCss,
          borderRadius: resolvedRadius,
          border: strokeWidth
            ? `${strokeWidth}px ${strokeStyle} ${strokeColor}`
            : undefined,
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
          opacity,
          transform: flipTransform,
          boxSizing: 'border-box',
        }}
      />
    );
  }

  // Ring frame
  if (kind === 'circle-ring') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: resolvedRadius,
          background: isNone ? 'transparent' : isGradient ? `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd})` : fillColor,
          border: `${Math.max(2, strokeWidth)}px ${strokeStyle} ${strokeColor}`,
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
          opacity,
          transform: flipTransform,
          boxSizing: 'border-box',
        }}
      />
    );
  }

  // Vector SVG geometric & newsletter shapes
  const radAngle = (gradAngle * Math.PI) / 180;
  const x1 = 50 - Math.sin(radAngle) * 50;
  const y1 = 50 + Math.cos(radAngle) * 50;
  const x2 = 50 + Math.sin(radAngle) * 50;
  const y2 = 50 - Math.cos(radAngle) * 50;
  const hasRadiusClip = Boolean(s.borderRadius && s.borderRadius !== '0px');
  const shouldClipBox = Boolean(backdropCss) || (hasRadiusClip && kind === 'ribbon-wave');
  const boxW = element.w || 120;
  const boxH = element.h || 120;
  const rVb = Math.min(24, (cornerPx / Math.max(24, Math.min(boxW, boxH))) * 100);
  const strokeShared = {
    stroke: strokeWidth ? strokeColor : 'none',
    strokeWidth,
    strokeDasharray: strokeDash,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  };

  const renderPoly = (pts) => (
    <path d={buildRoundedPolygonPath(pts, cornerPx, boxW, boxH)} fill={svgFill} {...strokeShared} />
  );

  const svgNode = (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      style={{
        display: 'block',
        overflow: shouldClipBox ? 'hidden' : 'visible',
        borderRadius: shouldClipBox ? resolvedRadius : undefined,
      }}
    >
      <defs>
        <linearGradient id={gradId} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
          <stop offset="0%" stopColor={gradStart} />
          <stop offset="100%" stopColor={gradEnd} />
        </linearGradient>
      </defs>

      {kind === 'triangle' && renderPoly([[50, 4], [96, 94], [4, 94]])}
      {kind === 'diamond' && renderPoly([[50, 4], [96, 50], [50, 96], [4, 50]])}
      {kind === 'pentagon' && renderPoly(buildPolygonPtsArray(5))}
      {kind === 'hexagon' && renderPoly(buildPolygonPtsArray(6, 50, 50, 46, 46, 0))}
      {kind === 'star' && renderPoly(buildStarPtsArray(5, 47, 20))}
      {kind === 'seal-burst' && renderPoly(buildStarPtsArray(12, 47, 36))}
      {kind === 'arrow' && renderPoly([[4, 34], [62, 34], [62, 12], [96, 50], [62, 88], [62, 66], [4, 66]])}
      {kind === 'double-arrow' &&
        renderPoly([[4, 50], [28, 16], [28, 36], [72, 36], [72, 16], [96, 50], [72, 84], [72, 64], [28, 64], [28, 84]])}
      {kind === 'chevron' && renderPoly([[4, 10], [74, 10], [96, 50], [74, 90], [4, 90], [26, 50]])}

      {kind === 'ribbon-wave' && (
        <path
          d="M 0,18 Q 25,0 50,18 T 100,18 L 100,82 Q 75,100 50,82 T 0,82 Z"
          fill={svgFill}
          {...strokeShared}
        />
      )}

      {kind === 'arch' && (
        <path
          d={
            rVb > 0.5
              ? `M 4,${(96 - Math.min(18, rVb)).toFixed(2)} L 4,50 A 46,46 0 0 1 96,50 L 96,${(96 - Math.min(18, rVb)).toFixed(2)} Q 96,96 ${(96 - Math.min(18, rVb)).toFixed(2)},96 L ${(4 + Math.min(18, rVb)).toFixed(2)},96 Q 4,96 4,${(96 - Math.min(18, rVb)).toFixed(2)} Z`
              : 'M 4,96 L 4,50 A 46,46 0 0 1 96,50 L 96,96 Z'
          }
          fill={svgFill}
          {...strokeShared}
        />
      )}

      {kind === 'corner-bracket' && (() => {
        const c = Math.min(18, rVb);
        return (
          <g
            fill="none"
            stroke={strokeWidth ? strokeColor : fillColor === 'none' ? '#6E479E' : fillColor}
            strokeWidth={Math.max(4, strokeWidth || 5)}
            strokeLinecap={c > 0.5 ? 'round' : 'square'}
            strokeLinejoin={c > 0.5 ? 'round' : 'miter'}
            strokeDasharray={strokeDash}
          >
            <path d={c > 0.5 ? `M 4,28 L 4,${4 + c} Q 4,4 ${4 + c},4 L 28,4` : 'M 4,28 L 4,4 L 28,4'} vectorEffect="non-scaling-stroke" />
            <path d={c > 0.5 ? `M 72,4 L ${96 - c},4 Q 96,4 96,${4 + c} L 96,28` : 'M 72,4 L 96,4 L 96,28'} vectorEffect="non-scaling-stroke" />
            <path d={c > 0.5 ? `M 4,72 L 4,${96 - c} Q 4,96 ${4 + c},96 L 28,96` : 'M 4,72 L 4,96 L 28,96'} vectorEffect="non-scaling-stroke" />
            <path d={c > 0.5 ? `M 72,96 L ${96 - c},96 Q 96,96 96,${96 - c} L 96,72` : 'M 72,96 L 96,96 L 96,72'} vectorEffect="non-scaling-stroke" />
          </g>
        );
      })()}

      {kind === 'callout-bubble' &&
        renderPoly([[4, 8], [96, 8], [96, 78], [42, 78], [22, 96], [26, 78], [4, 78]])}
    </svg>
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        opacity,
        transform: flipTransform,
        filter: effects.svgFilter,
        mixBlendMode: blendMode,
        background: backdropCss,
        padding: padPx ? `${padPx}px` : undefined,
        borderRadius: shouldClipBox ? resolvedRadius : undefined,
        overflow: shouldClipBox ? 'hidden' : 'visible',
        boxSizing: 'border-box',
      }}
    >
      {svgNode}
    </div>
  );
}

export function ShapeToolIcon({ kind, active = false }) {
  const stroke = active ? '#FFFFFF' : '#475569';
  const fill = active ? 'rgba(255,255,255,0.22)' : 'rgba(110,71,158,0.14)';

  return (
    <svg viewBox="0 0 24 24" width="16" height="16" className="shrink-0">
      {kind === 'rect' && <rect x="3" y="5" width="18" height="14" fill={fill} stroke={stroke} strokeWidth="1.7" />}
      {kind === 'rounded-rect' && (
        <rect x="3" y="5" width="18" height="14" rx="4" fill={fill} stroke={stroke} strokeWidth="1.7" />
      )}
      {kind === 'pill' && (
        <rect x="2" y="7" width="20" height="10" rx="5" fill={fill} stroke={stroke} strokeWidth="1.7" />
      )}
      {kind === 'circle' && <circle cx="12" cy="12" r="8" fill={fill} stroke={stroke} strokeWidth="1.7" />}
      {kind === 'circle-ring' && (
        <circle cx="12" cy="12" r="7.5" fill="none" stroke={stroke} strokeWidth="2.8" />
      )}
      {kind === 'triangle' && (
        <polygon points="12,4 21,20 3,20" fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      )}
      {kind === 'diamond' && (
        <polygon points="12,3 21,12 12,21 3,12" fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      )}
      {kind === 'pentagon' && (
        <polygon points="12,3 21,9.5 17.5,20 6.5,20 3,9.5" fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      )}
      {kind === 'hexagon' && (
        <polygon points="6.5,4 17.5,4 21.5,12 17.5,20 6.5,20 2.5,12" fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      )}
      {kind === 'star' && (
        <polygon
          points="12,2.5 14.9,8.5 21.5,9.4 16.7,14 17.9,20.5 12,17.4 6.1,20.5 7.3,14 2.5,9.4 9.1,8.5"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {kind === 'seal-burst' && (
        <polygon
          points="12,2 14.5,5 18.2,3.8 18.5,7.5 22,9 19.8,12 22,15 18.5,16.5 18.2,20.2 14.5,19 12,22 9.5,19 5.8,20.2 5.5,16.5 2,15 4.2,12 2,9 5.5,7.5 5.8,3.8 9.5,5"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.3"
        />
      )}
      {kind === 'line' && <line x1="3" y1="19" x2="21" y2="5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />}
      {kind === 'arrow' && (
        <path d="M3 12h15m0 0l-5-5m5 5l-5 5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {kind === 'double-arrow' && (
        <path d="M4 12h16M4 12l4-4M4 12l4 4m12-4l-4-4m4 4l-4 4" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {kind === 'chevron' && (
        <polygon points="3,6 16,6 21,12 16,18 3,18 8,12" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      )}
      {kind === 'ribbon-wave' && (
        <path d="M2 8q5-4 10 0t10 0v8q-5 4-10 0t-10 0z" fill={fill} stroke={stroke} strokeWidth="1.6" />
      )}
      {kind === 'arch' && (
        <path d="M4 20V12a8 8 0 0 1 16 0v8z" fill={fill} stroke={stroke} strokeWidth="1.7" />
      )}
      {kind === 'corner-bracket' && (
        <path d="M4 9V4h5M15 4h5v5M4 15v5h5m6 0h5v-5" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="square" />
      )}
      {kind === 'callout-bubble' && (
        <path d="M4 5h16v11h-9l-4 4v-4H4z" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      )}
      {(kind === 'diagonal-stripes-teal' || kind === 'diagonal-stripes-gray') && (
        <g stroke={kind === 'diagonal-stripes-teal' ? '#0D9488' : stroke} strokeWidth="1.8">
          <line x1="4" y1="12" x2="12" y2="4" />
          <line x1="4" y1="20" x2="20" y2="4" />
          <line x1="12" y1="20" x2="20" y2="12" />
        </g>
      )}
      {kind === 'dot-grid' && (
        <g fill={stroke}>
          <circle cx="6" cy="6" r="1.5" />
          <circle cx="12" cy="6" r="1.5" />
          <circle cx="18" cy="6" r="1.5" />
          <circle cx="6" cy="12" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="18" cy="12" r="1.5" />
          <circle cx="6" cy="18" r="1.5" />
          <circle cx="12" cy="18" r="1.5" />
          <circle cx="18" cy="18" r="1.5" />
        </g>
      )}
    </svg>
  );
}
