import React, { useId } from 'react';
import { resolveAssetUrl } from '../../api/client';
import {
  buildCssGradient,
  buildRoundedPolygonPath,
  parseCornerRadius,
  resolveBackdropCss,
  resolveBorderCssProperties,
  resolveBorderGradientOverlayStyle,
  resolveEffectsCss,
  resolveElementGradientConfig,
  resolveFillCss,
  resolveShapeBorderRadius,
  resolveSvgGradientData,
} from '../../shared/styleHelpers';
import { buildCustomSvgPathD } from '../../shared/customShapeHelpers';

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

function getVectorShapePathD(kind, element, cornerPx, boxW, boxH) {
  const poly = (pts) => buildRoundedPolygonPath(pts, cornerPx, boxW, boxH);
  if (kind === 'triangle') return poly([[50, 4], [96, 94], [4, 94]]);
  if (kind === 'diamond') return poly([[50, 4], [96, 50], [50, 96], [4, 50]]);
  if (kind === 'pentagon') return poly(buildPolygonPtsArray(5));
  if (kind === 'hexagon') return poly(buildPolygonPtsArray(6, 50, 50, 46, 46, 0));
  if (kind === 'octagon') return poly(buildPolygonPtsArray(8, 50, 50, 46, 46, -67.5));
  if (kind === 'star') return poly(buildStarPtsArray(5, 47, 20));
  if (kind === 'seal-burst') return poly(buildStarPtsArray(12, 47, 36));
  if (kind === 'badge-shield') {
    return 'M 10,10 C 26,10 38,4 50,4 C 62,4 74,10 90,10 C 90,34 90,54 88,54 C 84,74 68,88 50,96 C 32,88 16,74 12,54 C 10,34 10,34 10,10 Z';
  }
  if (kind === 'banner-ribbon') {
    return poly([[2, 16], [98, 16], [88, 50], [98, 84], [2, 84], [12, 50]]);
  }
  if (kind === 'arrow') return poly([[4, 34], [62, 34], [62, 12], [96, 50], [62, 88], [62, 66], [4, 66]]);
  if (kind === 'double-arrow') {
    return poly([[4, 50], [28, 16], [28, 36], [72, 36], [72, 16], [96, 50], [72, 84], [72, 64], [28, 64], [28, 84]]);
  }
  if (kind === 'chevron') return poly([[4, 10], [74, 10], [96, 50], [74, 90], [4, 90], [26, 50]]);
  if (kind === 'curved-line') {
    return 'M 4,78 C 28,16 36,50 50,50 C 64,50 72,84 96,22';
  }
  if (kind === 'elbow-connector') {
    return 'M 4,20 L 50,20 L 50,80 L 96,80';
  }
  if (kind === 'ribbon-wave') return 'M 0,18 Q 25,0 50,18 T 100,18 L 100,82 Q 75,100 50,82 T 0,82 Z';
  if (kind === 'arch') {
    const rVb = Math.min(24, (cornerPx / Math.max(24, Math.min(boxW, boxH))) * 100);
    return rVb > 0.5
      ? `M 4,${(96 - Math.min(18, rVb)).toFixed(2)} L 4,50 A 46,46 0 0 1 96,50 L 96,${(96 - Math.min(18, rVb)).toFixed(2)} Q 96,96 ${(96 - Math.min(18, rVb)).toFixed(2)},96 L ${(4 + Math.min(18, rVb)).toFixed(2)},96 Q 4,96 4,${(96 - Math.min(18, rVb)).toFixed(2)} Z`
      : 'M 4,96 L 4,50 A 46,46 0 0 1 96,50 L 96,96 Z';
  }
  if (kind === 'callout-bubble') {
    return poly([[4, 8], [96, 8], [96, 78], [42, 78], [22, 96], [26, 78], [4, 78]]);
  }
  if (kind === 'blob-organic') {
    return 'M 52,6 C 76,7 95,20 94,42 C 93,64 84,84 64,92 C 42,98 28,94 14,78 C 4,62 5,44 16,28 C 30,10 30,5 52,6 Z';
  }
  if (kind === 'blob-pebble') {
    return 'M 48,8 C 72,8 94,22 94,46 C 94,72 78,94 54,92 C 26,90 8,78 6,52 C 8,22 24,8 48,8 Z';
  }
  if (kind === 'blob-splash') {
    return 'M 50,6 C 66,6 76,10 84,22 C 96,32 98,48 90,62 C 82,78 74,92 58,94 C 42,96 28,94 16,80 C 6,66 4,50 12,36 C 22,16 34,6 50,6 Z';
  }
  if (kind === 'custom' && element.customPath) {
    return buildCustomSvgPathD(element.customPath);
  }
  return '';
}

function renderSvgGradientDef(id, svgGradData) {
  if (!svgGradData || svgGradData.kind === 'conic') return null;
  if (svgGradData.kind === 'radial') {
    return (
      <radialGradient id={id} cx={svgGradData.cx} cy={svgGradData.cy} r={svgGradData.r}>
        {svgGradData.stops.map((st) => (
          <stop
            key={st.id}
            offset={`${st.position}%`}
            stopColor={st.color}
            stopOpacity={st.opacity}
          />
        ))}
      </radialGradient>
    );
  }
  return (
    <linearGradient
      id={id}
      x1={svgGradData.x1}
      y1={svgGradData.y1}
      x2={svgGradData.x2}
      y2={svgGradData.y2}
    >
      {svgGradData.stops.map((st) => (
        <stop
          key={st.id}
          offset={`${st.position}%`}
          stopColor={st.color}
          stopOpacity={st.opacity}
        />
      ))}
    </linearGradient>
  );
}

function renderImageFillContent(imageFillData) {
  if (!imageFillData?.hasImage) return null;
  return (
    <>
      <img
        src={resolveAssetUrl(imageFillData.src)}
        alt=""
        referrerPolicy="no-referrer"
        draggable={false}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          objectFit: imageFillData.objectFit,
          opacity: imageFillData.opacity,
          filter: imageFillData.filterCss,
          transform: imageFillData.transformCss,
          transformOrigin: 'center center',
          pointerEvents: 'none',
        }}
      />
      {imageFillData.overlayBackground && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: imageFillData.overlayBackground,
            pointerEvents: 'none',
          }}
        />
      )}
    </>
  );
}

function renderPatternFillContent(patternCss) {
  if (!patternCss) return null;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: patternCss.backgroundColor,
        backgroundImage: patternCss.backgroundImage,
        backgroundSize: patternCss.backgroundSize,
        backgroundPosition: patternCss.backgroundPosition,
        pointerEvents: 'none',
      }}
    />
  );
}

export function ShapeVisual({ element }) {
  const rawId = useId();
  const cleanId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `shape-grad-${cleanId}`;
  const borderGradId = `shape-bgrad-${cleanId}`;
  const clipId = `shape-clip-${cleanId}`;
  const dotId = `shape-dot-${cleanId}`;
  const doubleMaskId = `shape-dbl-${cleanId}`;
  const outlineMaskId = `shape-out-${cleanId}`;
  const s = element.style || {};
  const kind = element.shapeKind || (element.type === 'divider' ? 'line' : 'rect');

  const flipTransform =
    s.flipX || s.flipY ? `scale(${s.flipX ? -1 : 1}, ${s.flipY ? -1 : 1})` : undefined;
  const effects = resolveEffectsCss(s);
  const opacity = s.opacity ?? 1;
  const blendMode = s.mixBlendMode && s.mixBlendMode !== 'normal' ? s.mixBlendMode : undefined;

  const fillResolved = resolveFillCss(s, '#6E479E');
  const isGradient = fillResolved.isGradient;
  const isImage = fillResolved.isImage && Boolean(fillResolved.imageFillData?.hasImage);
  const isPattern = fillResolved.isPattern && Boolean(fillResolved.patternCss);
  const isNone = fillResolved.isNone;
  const fillColor = isNone ? 'none' : s.backgroundColor || '#6E479E';
  const svgFillGradData = isGradient ? resolveSvgGradientData(fillResolved.gradientConfig) : null;
  const svgFill =
    isNone || isImage || isPattern
      ? 'none'
      : isGradient
      ? svgFillGradData?.kind === 'conic'
        ? 'none'
        : `url(#${gradId})`
      : fillColor;

  const backdropCss = resolveBackdropCss(s);
  const padPx = Number(s.padding ?? 0);

  const borderInfo = resolveBorderCssProperties(
    s,
    '#3B1E66',
    s.borderWidth ?? (kind === 'circle-ring' ? 6 : 0)
  );
  const strokeWidth = borderInfo.width;
  const strokeColor = borderInfo.color;
  const strokeStyle = borderInfo.borderStyle;
  const strokeDash = getStrokeDash(strokeStyle, Math.max(1, strokeWidth));
  const hasGradientBorder =
    s.borderFillType === 'gradient' && strokeWidth > 0 && Boolean(s.borderGradient?.stops?.length);
  const borderGradData = hasGradientBorder
    ? resolveSvgGradientData(resolveElementGradientConfig(s, 'border'))
    : null;
  const resolvedRadius = resolveShapeBorderRadius(kind, s);
  const parsedCorner = parseCornerRadius(resolvedRadius);
  const cornerPx = Math.max(parsedCorner.tl, parsedCorner.tr, parsedCorner.br, parsedCorner.bl);
  const cssBorderOverlay = resolveBorderGradientOverlayStyle(s, resolvedRadius, strokeWidth);

  // Diagonal stripes & dot grid legacy patterns
  if (kind === 'diagonal-stripes-teal' || kind === 'diagonal-stripes-gray') {
    const defaultCol = kind === 'diagonal-stripes-teal' ? '#B9E5E3' : '#CBD5E1';
    const stripeColor =
      s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : defaultCol;
    const stripeWidth = kind === 'diagonal-stripes-teal' ? 6 : 5;
    const stripeGap = kind === 'diagonal-stripes-teal' ? 15 : 14;
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          opacity,
          transform: flipTransform,
          mixBlendMode: blendMode,
          background: backdropCss,
          padding: padPx ? `${padPx}px` : undefined,
          borderRadius: resolvedRadius,
          border:
            strokeWidth && !cssBorderOverlay
              ? `${strokeWidth}px ${strokeStyle} ${strokeColor}`
              : undefined,
          outline: borderInfo.outlineCss,
          outlineOffset: borderInfo.outlineWidth > 0 ? `${borderInfo.outlineOffset}px` : undefined,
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
        {cssBorderOverlay && <div style={cssBorderOverlay} />}
      </div>
    );
  }

  if (kind === 'dot-grid') {
    const dotColor = s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : '#6E479E';
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          opacity,
          transform: flipTransform,
          mixBlendMode: blendMode,
          background: backdropCss,
          padding: padPx ? `${padPx}px` : undefined,
          borderRadius: resolvedRadius,
          border:
            strokeWidth && !cssBorderOverlay
              ? `${strokeWidth}px ${strokeStyle} ${strokeColor}`
              : undefined,
          outline: borderInfo.outlineCss,
          outlineOffset: borderInfo.outlineWidth > 0 ? `${borderInfo.outlineOffset}px` : undefined,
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
        {cssBorderOverlay && <div style={cssBorderOverlay} />}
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
              background: isGradient ? fillResolved.backgroundCss : lineColor,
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

  // Basic CSS box shapes (Rectangle, Rounded Rect, Pill, Circle, Ellipse)
  if (
    kind === 'rect' ||
    kind === 'rectangle' ||
    kind === 'rounded-rect' ||
    kind === 'pill' ||
    kind === 'circle' ||
    kind === 'ellipse'
  ) {
    const bgCss = isNone || isImage || isPattern ? 'transparent' : isGradient ? fillResolved.backgroundCss : fillColor;

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: bgCss,
          borderRadius: resolvedRadius,
          border:
            strokeWidth && !cssBorderOverlay
              ? `${strokeWidth}px ${strokeStyle} ${strokeColor}`
              : undefined,
          outline: borderInfo.outlineCss,
          outlineOffset: borderInfo.outlineWidth > 0 ? `${borderInfo.outlineOffset}px` : undefined,
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
          opacity,
          transform: flipTransform,
          boxSizing: 'border-box',
        }}
      >
        {(isImage || isPattern) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: resolvedRadius,
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          >
            {isPattern && renderPatternFillContent(fillResolved.patternCss)}
            {isImage && renderImageFillContent(fillResolved.imageFillData)}
          </div>
        )}
        {cssBorderOverlay && <div style={cssBorderOverlay} />}
      </div>
    );
  }

  // Ring frame
  if (kind === 'circle-ring') {
    const ringBw = Math.max(2, strokeWidth);
    const ringBorderOverlay = resolveBorderGradientOverlayStyle(s, resolvedRadius, ringBw);
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: resolvedRadius,
          background: isNone || isImage || isPattern ? 'transparent' : isGradient ? fillResolved.backgroundCss : fillColor,
          border: ringBorderOverlay ? undefined : `${ringBw}px ${strokeStyle} ${strokeColor}`,
          outline: borderInfo.outlineCss,
          outlineOffset: borderInfo.outlineWidth > 0 ? `${borderInfo.outlineOffset}px` : undefined,
          boxShadow: effects.boxShadow,
          filter: effects.layerBlurFilter,
          mixBlendMode: blendMode,
          opacity,
          transform: flipTransform,
          boxSizing: 'border-box',
        }}
      >
        {(isImage || isPattern) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: resolvedRadius,
              overflow: 'hidden',
              pointerEvents: 'none',
            }}
          >
            {isPattern && renderPatternFillContent(fillResolved.patternCss)}
            {isImage && renderImageFillContent(fillResolved.imageFillData)}
          </div>
        )}
        {ringBorderOverlay && <div style={ringBorderOverlay} />}
      </div>
    );
  }

  // Vector SVG geometric, organic & custom shapes
  const hasRadiusClip = Boolean(s.borderRadius && s.borderRadius !== '0px');
  const shouldClipBox = Boolean(backdropCss) || (hasRadiusClip && kind === 'ribbon-wave');
  const boxW = element.w || 120;
  const boxH = element.h || 120;
  const rVb = Math.min(24, (cornerPx / Math.max(24, Math.min(boxW, boxH))) * 100);
  const svgStrokePaint = strokeWidth
    ? hasGradientBorder && borderGradData && borderGradData.kind !== 'conic'
      ? `url(#${borderGradId})`
      : hasGradientBorder
      ? borderGradData?.stops?.[0]?.color || strokeColor
      : strokeColor
    : 'none';
  const strokeShared = {
    stroke: svgStrokePaint,
    strokeWidth,
    strokeDasharray: strokeDash,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  };

  const shapePathD = getVectorShapePathD(kind, element, cornerPx, boxW, boxH);
  const isCustomOpen =
    kind === 'curved-line' ||
    kind === 'elbow-connector' ||
    (kind === 'custom' && element.customPath && !element.customPath.closed);
  const useConicClipDiv =
    !isNone && isGradient && svgFillGradData?.kind === 'conic' && !isCustomOpen && Boolean(shapePathD);
  const useHtmlUnderlayClip =
    !isCustomOpen &&
    Boolean(shapePathD) &&
    (useConicClipDiv || isImage || isPattern);
  const isDoubleBorder = strokeStyle === 'double' && strokeWidth > 0 && Boolean(shapePathD);
  const hasOutline = borderInfo.outlineWidth > 0 && Boolean(shapePathD) && !isCustomOpen;

  const svgNode = (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      style={{
        display: 'block',
        position: 'relative',
        zIndex: 1,
        overflow: shouldClipBox ? 'hidden' : 'visible',
        borderRadius: shouldClipBox ? resolvedRadius : undefined,
      }}
    >
      <defs>
        {renderSvgGradientDef(gradId, svgFillGradData)}
        {borderGradData && renderSvgGradientDef(borderGradId, borderGradData)}
        {useHtmlUnderlayClip && (
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d={shapePathD} transform="scale(0.01, 0.01)" />
          </clipPath>
        )}
        {isDoubleBorder && (
          <mask id={doubleMaskId} maskUnits="userSpaceOnUse" x="-30" y="-30" width="160" height="160">
            <rect x="-30" y="-30" width="160" height="160" fill="black" />
            <path
              d={shapePathD}
              fill="none"
              stroke="white"
              strokeWidth={Math.max(3, strokeWidth)}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={shapePathD}
              fill="none"
              stroke="black"
              strokeWidth={Math.max(1.2, Math.max(3, strokeWidth) * 0.36)}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </mask>
        )}
        {hasOutline && (
          <mask id={outlineMaskId} maskUnits="userSpaceOnUse" x="-40" y="-40" width="180" height="180">
            <rect x="-40" y="-40" width="180" height="180" fill="black" />
            <path
              d={shapePathD}
              fill="none"
              stroke="white"
              strokeWidth={strokeWidth + (Math.max(0, borderInfo.outlineOffset) + borderInfo.outlineWidth) * 2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={shapePathD}
              fill="black"
              stroke="black"
              strokeWidth={strokeWidth + Math.max(0, borderInfo.outlineOffset) * 2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </mask>
        )}
      </defs>

      {hasOutline && (
        <path
          d={shapePathD}
          fill="none"
          stroke={borderInfo.outlineColor}
          strokeWidth={strokeWidth + (Math.max(0, borderInfo.outlineOffset) + borderInfo.outlineWidth) * 2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          mask={`url(#${outlineMaskId})`}
        />
      )}

      {kind === 'corner-bracket' ? (() => {
        const c = Math.min(18, rVb);
        const bracketStroke = strokeWidth
          ? svgStrokePaint
          : isGradient && svgFillGradData?.kind !== 'conic'
          ? `url(#${gradId})`
          : fillColor === 'none'
          ? '#6E479E'
          : fillColor;
        return (
          <g
            fill="none"
            stroke={bracketStroke}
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
      })() : isCustomOpen && shapePathD ? (
        <path
          d={shapePathD}
          fill="none"
          stroke={
            hasGradientBorder && borderGradData && borderGradData.kind !== 'conic'
              ? `url(#${borderGradId})`
              : isGradient && svgFillGradData?.kind !== 'conic'
              ? `url(#${gradId})`
              : strokeWidth
              ? strokeColor
              : fillColor !== 'none'
              ? fillColor
              : '#6E479E'
          }
          strokeWidth={Math.max(2, strokeWidth || 2.5)}
          strokeDasharray={strokeDash}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          mask={isDoubleBorder ? `url(#${doubleMaskId})` : undefined}
        />
      ) : shapePathD ? (
        <>
          <path
            d={shapePathD}
            fill={svgFill}
            stroke={isDoubleBorder ? 'none' : strokeShared.stroke}
            strokeWidth={isDoubleBorder ? 0 : strokeShared.strokeWidth}
            strokeDasharray={isDoubleBorder ? undefined : strokeShared.strokeDasharray}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {isDoubleBorder && (
            <path
              d={shapePathD}
              fill="none"
              stroke={svgStrokePaint}
              strokeWidth={Math.max(3, strokeWidth)}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              mask={`url(#${doubleMaskId})`}
            />
          )}
        </>
      ) : null}
    </svg>
  );

  return (
    <div
      style={{
        position: 'relative',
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
      {useHtmlUnderlayClip && (
        <div
          style={{
            position: 'absolute',
            inset: padPx ? `${padPx}px` : 0,
            background: useConicClipDiv ? buildCssGradient(fillResolved.gradientConfig) : undefined,
            clipPath: `url(#${clipId})`,
            WebkitClipPath: `url(#${clipId})`,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          {isPattern && renderPatternFillContent(fillResolved.patternCss)}
          {isImage && renderImageFillContent(fillResolved.imageFillData)}
        </div>
      )}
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
      {kind === 'ellipse' && <ellipse cx="12" cy="12" rx="9" ry="6" fill={fill} stroke={stroke} strokeWidth="1.7" />}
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
      {kind === 'octagon' && (
        <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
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
      {kind === 'badge-shield' && (
        <path d="M5 4.5 Q12 2.5 19 4.5 V12.5 C19 16.5 15.5 19.5 12 21 C8.5 19.5 5 16.5 5 12.5 Z" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      )}
      {kind === 'line' && <line x1="3" y1="19" x2="21" y2="5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />}
      {kind === 'curved-line' && (
        <path d="M3 18 C8 5, 16 19, 21 6" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
      )}
      {kind === 'elbow-connector' && (
        <path d="M3 6 H12 V18 H21" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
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
      {kind === 'banner-ribbon' && (
        <polygon points="2,6 22,6 19.5,12 22,18 2,18 4.5,12" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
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
      {kind === 'blob-organic' && (
        <path d="M12 3.5 C16.5 3.5 20.5 6.5 20.5 11 C20.5 16 17.5 20.5 13 20.5 C8.5 20.5 4 18 4 13.5 C4 8.5 7.5 3.5 12 3.5 Z" fill={fill} stroke={stroke} strokeWidth="1.6" />
      )}
      {kind === 'blob-pebble' && (
        <path d="M11 4 C16.5 4 21 7 21 12 C21 17 17 20 12 20 C6.5 20 3 16.5 3 12 C3 7 6.5 4 11 4 Z" fill={fill} stroke={stroke} strokeWidth="1.6" />
      )}
      {kind === 'blob-splash' && (
        <path d="M12 3 C15 3 18 5 19.5 8 C21.5 11 20.5 15 18.5 17.5 C16 20.5 12 21 9 19 C5 17 3 13 4.5 9.5 C6 5.5 9 3 12 3 Z" fill={fill} stroke={stroke} strokeWidth="1.6" />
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
      {kind === 'custom' && (
        <g fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 18 C 6 7, 14 5, 20 10 L 17 19 Z" fill={fill} />
          <rect x="2.5" y="16.5" width="3" height="3" fill="#fff" stroke={stroke} strokeWidth="1.3" />
          <rect x="18.5" y="8.5" width="3" height="3" fill="#fff" stroke={stroke} strokeWidth="1.3" />
          <circle cx="12" cy="7" r="1.5" fill="#fff" stroke={stroke} strokeWidth="1.3" />
        </g>
      )}
    </svg>
  );
}
