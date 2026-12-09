export const SHADOW_PRESETS = [
  {
    id: 'none',
    label: 'None',
    shadow: false,
    shadowX: 0,
    shadowY: 0,
    shadowBlur: 0,
    shadowSpread: 0,
    shadowColor: '#0F172A',
    shadowOpacity: 0,
    shadowInset: false,
  },
  {
    id: 'soft',
    label: 'Soft',
    shadow: true,
    shadowX: 0,
    shadowY: 2,
    shadowBlur: 8,
    shadowSpread: 0,
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowInset: false,
  },
  {
    id: 'medium',
    label: 'Medium',
    shadow: true,
    shadowX: 0,
    shadowY: 8,
    shadowBlur: 22,
    shadowSpread: 0,
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowInset: false,
  },
  {
    id: 'deep',
    label: 'Deep',
    shadow: true,
    shadowX: 0,
    shadowY: 18,
    shadowBlur: 38,
    shadowSpread: -4,
    shadowColor: '#0F172A',
    shadowOpacity: 0.28,
    shadowInset: false,
  },
  {
    id: 'hard',
    label: 'Hard',
    shadow: true,
    shadowX: 6,
    shadowY: 6,
    shadowBlur: 0,
    shadowSpread: 0,
    shadowColor: '#0F172A',
    shadowOpacity: 0.85,
    shadowInset: false,
  },
  {
    id: 'glow',
    label: 'Glow',
    shadow: true,
    shadowX: 0,
    shadowY: 0,
    shadowBlur: 24,
    shadowSpread: 4,
    shadowColor: '#6E479E',
    shadowOpacity: 0.48,
    shadowInset: false,
  },
  {
    id: 'inner',
    label: 'Inner',
    shadow: true,
    shadowX: 0,
    shadowY: 4,
    shadowBlur: 14,
    shadowSpread: 0,
    shadowColor: '#0F172A',
    shadowOpacity: 0.28,
    shadowInset: true,
  },
  {
    id: 'custom',
    label: 'Custom',
    shadow: true,
    shadowX: 0,
    shadowY: 10,
    shadowBlur: 24,
    shadowSpread: 0,
    shadowColor: '#0F172A',
    shadowOpacity: 0.22,
    shadowInset: false,
  },
];

export const GRADIENT_PRESETS = [
  {
    id: 'royal-purple',
    label: 'Royal Purple',
    start: '#6E479E',
    end: '#D96497',
    angle: 135,
    config: {
      type: 'linear',
      angle: 135,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 0,
      endX: 100,
      endY: 100,
      stops: [
        { id: 'gp-rp-1', color: '#6E479E', position: 0, opacity: 1 },
        { id: 'gp-rp-2', color: '#A855F7', position: 50, opacity: 1 },
        { id: 'gp-rp-3', color: '#D96497', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'indigo-sky',
    label: 'Indigo Sky',
    start: '#312E81',
    end: '#06B6D4',
    angle: 135,
    config: {
      type: 'linear',
      angle: 135,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 0,
      endX: 100,
      endY: 100,
      stops: [
        { id: 'gp-is-1', color: '#312E81', position: 0, opacity: 1 },
        { id: 'gp-is-2', color: '#2563EB', position: 55, opacity: 1 },
        { id: 'gp-is-3', color: '#06B6D4', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'teal-ocean',
    label: 'Teal Ocean',
    start: '#0F766E',
    end: '#38BDF8',
    angle: 90,
    config: {
      type: 'linear',
      angle: 90,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 50,
      endX: 100,
      endY: 50,
      stops: [
        { id: 'gp-to-1', color: '#0F766E', position: 0, opacity: 1 },
        { id: 'gp-to-2', color: '#14B8A6', position: 52, opacity: 1 },
        { id: 'gp-to-3', color: '#38BDF8', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'sunset-flame',
    label: 'Sunset Flame',
    start: '#BE123C',
    end: '#FACC15',
    angle: 120,
    config: {
      type: 'linear',
      angle: 120,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 0,
      endX: 100,
      endY: 100,
      stops: [
        { id: 'gp-sf-1', color: '#BE123C', position: 0, opacity: 1 },
        { id: 'gp-sf-2', color: '#F97316', position: 50, opacity: 1 },
        { id: 'gp-sf-3', color: '#FACC15', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'prism-spectrum',
    label: 'Prism Spectrum',
    start: '#EF4444',
    end: '#8B5CF6',
    angle: 90,
    config: {
      type: 'linear',
      angle: 90,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 50,
      endX: 100,
      endY: 50,
      stops: [
        { id: 'gp-ps-1', color: '#EF4444', position: 0, opacity: 1 },
        { id: 'gp-ps-2', color: '#F97316', position: 25, opacity: 1 },
        { id: 'gp-ps-3', color: '#EAB308', position: 45, opacity: 1 },
        { id: 'gp-ps-4', color: '#22C55E', position: 65, opacity: 1 },
        { id: 'gp-ps-5', color: '#3B82F6', position: 85, opacity: 1 },
        { id: 'gp-ps-6', color: '#8B5CF6', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'amber-gold',
    label: 'Amber Gold',
    start: '#92400E',
    end: '#FDE68A',
    angle: 135,
    config: {
      type: 'linear',
      angle: 135,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 0,
      endX: 100,
      endY: 100,
      stops: [
        { id: 'gp-ag-1', color: '#92400E', position: 0, opacity: 1 },
        { id: 'gp-ag-2', color: '#F59E0B', position: 50, opacity: 1 },
        { id: 'gp-ag-3', color: '#FDE68A', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'aurora-radial',
    label: 'Aurora Radial',
    start: '#EC4899',
    end: '#1E1B4B',
    angle: 135,
    config: {
      type: 'radial',
      angle: 135,
      centerX: 35,
      centerY: 35,
      radialShape: 'circle',
      radialSize: 'farthest-corner',
      startX: 0,
      startY: 0,
      endX: 100,
      endY: 100,
      stops: [
        { id: 'gp-ar-1', color: '#F472B6', position: 0, opacity: 1 },
        { id: 'gp-ar-2', color: '#7C3AED', position: 48, opacity: 1 },
        { id: 'gp-ar-3', color: '#1E1B4B', position: 100, opacity: 1 },
      ],
    },
  },
  {
    id: 'slate-glass',
    label: 'Slate Glass Fade',
    start: '#0F172A',
    end: '#94A3B8',
    angle: 180,
    config: {
      type: 'linear',
      angle: 180,
      centerX: 50,
      centerY: 50,
      radialShape: 'ellipse',
      radialSize: 'farthest-corner',
      startX: 50,
      startY: 0,
      endX: 50,
      endY: 100,
      stops: [
        { id: 'gp-sg-1', color: '#0F172A', position: 0, opacity: 0.95 },
        { id: 'gp-sg-2', color: '#475569', position: 55, opacity: 0.65 },
        { id: 'gp-sg-3', color: '#CBD5E1', position: 100, opacity: 0.1 },
      ],
    },
  },
];

export const BLEND_MODES = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'color-burn', label: 'Color Burn' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
];

export const PATTERN_PRESETS = [
  { id: 'stripes', label: 'Diagonal Stripes' },
  { id: 'dots', label: 'Polka Dots' },
  { id: 'grid', label: 'Blueprint Grid' },
  { id: 'checker', label: 'Checkerboard' },
  { id: 'crosshatch', label: 'Crosshatch' },
  { id: 'waves', label: 'Wave Lines' },
];

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return { r: 110, g: 71, b: 158 };
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return { r: 110, g: 71, b: 158 };
}

export function rgbToHex(r, g, b) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0))).toString(16).padStart(2, '0').toUpperCase();
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function parseColorInput(raw) {
  if (!raw || typeof raw !== 'string') return { valid: false, hex: '#6E479E', opacity: undefined };
  const trimmed = raw.trim();
  const hexMatch3 = trimmed.match(/^#([0-9a-f]{3})$/i);
  if (hexMatch3) {
    const c = hexMatch3[1];
    return {
      valid: true,
      hex: `#${c[0]}${c[0]}${c[1]}${c[1]}${c[2]}${c[2]}`.toUpperCase(),
      opacity: undefined,
    };
  }
  const hexMatch6 = trimmed.match(/^#([0-9a-f]{6})$/i);
  if (hexMatch6) {
    return { valid: true, hex: `#${hexMatch6[1].toUpperCase()}`, opacity: undefined };
  }
  const hexMatch8 = trimmed.match(/^#([0-9a-f]{8})$/i);
  if (hexMatch8) {
    const alpha = parseInt(hexMatch8[1].slice(6, 8), 16) / 255;
    return {
      valid: true,
      hex: `#${hexMatch8[1].slice(0, 6).toUpperCase()}`,
      opacity: Math.round(alpha * 100) / 100,
    };
  }
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
  );
  if (rgbMatch) {
    const hex = rgbToHex(rgbMatch[1], rgbMatch[2], rgbMatch[3]);
    let opacity;
    if (rgbMatch[4] !== undefined) {
      const aRaw = rgbMatch[4];
      opacity = aRaw.endsWith('%')
        ? clampNum(parseFloat(aRaw) / 100, 0, 1, 1)
        : clampNum(parseFloat(aRaw), 0, 1, 1);
      opacity = Math.round(opacity * 100) / 100;
    }
    return { valid: true, hex, opacity };
  }
  return { valid: false, hex: '#6E479E', opacity: undefined };
}

export function formatRgbString(hex, opacity = 1, includeAlpha = false) {
  const { r, g, b } = hexToRgb(hex);
  const op = Math.round(clampNum(opacity, 0, 1, 1) * 100) / 100;
  return includeAlpha ? `rgba(${r}, ${g}, ${b}, ${op})` : `rgb(${r}, ${g}, ${b})`;
}

export function hexToRgba(hex, opacity = 1) {
  const safeOp = Math.max(0, Math.min(1, Number.isFinite(Number(opacity)) ? Number(opacity) : 1));
  if (!hex || typeof hex !== 'string') {
    return `rgba(15, 23, 42, ${safeOp})`;
  }
  const parsed = parseColorInput(hex);
  if (parsed.valid) {
    const { r, g, b } = hexToRgb(parsed.hex);
    const effOp = parsed.opacity !== undefined && opacity === 1 ? parsed.opacity : safeOp;
    return `rgba(${r}, ${g}, ${b}, ${Math.round(effOp * 1000) / 1000})`;
  }
  return `rgba(15, 23, 42, ${safeOp})`;
}

export function resolveShadowParams(style = {}) {
  const presetKey = style.shadowPreset || (style.shadow ? 'medium' : 'none');
  const base = SHADOW_PRESETS.find((p) => p.id === presetKey) || SHADOW_PRESETS[0];

  const enabled = presetKey !== 'none' && (style.shadow !== false || Boolean(style.shadowPreset && style.shadowPreset !== 'none'));
  const x = style.shadowX !== undefined ? Number(style.shadowX) : base.shadowX;
  const y = style.shadowY !== undefined ? Number(style.shadowY) : base.shadowY;
  const blur = style.shadowBlur !== undefined ? Number(style.shadowBlur) : base.shadowBlur;
  const spread = style.shadowSpread !== undefined ? Number(style.shadowSpread) : base.shadowSpread;
  const color = style.shadowColor || base.shadowColor;
  const opacity = style.shadowOpacity !== undefined ? Number(style.shadowOpacity) : base.shadowOpacity;
  const inset = style.shadowInset !== undefined ? Boolean(style.shadowInset) : base.shadowInset;

  return {
    preset: presetKey,
    enabled,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    blur: Math.max(0, Number.isFinite(blur) ? blur : 0),
    spread: Number.isFinite(spread) ? spread : 0,
    color,
    opacity: Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 0.18)),
    inset,
  };
}

export function resolveShadowLayers(style = {}) {
  if (Array.isArray(style.shadows) && style.shadows.length > 0) {
    return style.shadows.map((layer, idx) => ({
      id: layer?.id || `sh-${idx}`,
      type: layer?.type || (layer?.inset ? 'inner' : 'drop'),
      enabled: layer?.enabled !== false,
      x: Number.isFinite(Number(layer?.x)) ? Number(layer.x) : 0,
      y: Number.isFinite(Number(layer?.y)) ? Number(layer.y) : 8,
      blur: Math.max(0, Number.isFinite(Number(layer?.blur)) ? Number(layer.blur) : 16),
      spread: Number.isFinite(Number(layer?.spread)) ? Number(layer.spread) : 0,
      color: layer?.color || '#0F172A',
      opacity: clampNum(layer?.opacity, 0, 1, 0.2),
      inset: Boolean(layer?.inset || layer?.type === 'inner'),
    }));
  }
  const sh = resolveShadowParams(style);
  if (!sh.enabled) return [];
  return [
    {
      id: 'sh-legacy',
      type: sh.inset ? 'inner' : sh.preset === 'glow' ? 'glow' : 'drop',
      enabled: true,
      x: sh.x,
      y: sh.y,
      blur: sh.blur,
      spread: sh.spread,
      color: sh.color,
      opacity: sh.opacity,
      inset: sh.inset,
    },
  ];
}

export function resolveEffectsCss(style = {}) {
  const layers = resolveShadowLayers(style).filter((l) => l.enabled);
  const boxShadowParts = layers.map((l) => {
    const rgba = hexToRgba(l.color, l.opacity);
    return `${l.inset ? 'inset ' : ''}${l.x}px ${l.y}px ${l.blur}px ${l.spread || 0}px ${rgba}`;
  });
  const boxShadow = boxShadowParts.length ? boxShadowParts.join(', ') : undefined;

  const filterParts = [];
  for (const l of layers) {
    if (!l.inset) {
      const rgba = hexToRgba(l.color, l.opacity);
      filterParts.push(`drop-shadow(${l.x}px ${l.y}px ${Math.max(0, Math.round(l.blur / 2))}px ${rgba})`);
    }
  }
  if (Number(style.blur) > 0) {
    filterParts.push(`blur(${Number(style.blur)}px)`);
  }

  return {
    boxShadow,
    svgFilter: filterParts.length ? filterParts.join(' ') : undefined,
    layerBlurFilter: Number(style.blur) > 0 ? `blur(${Number(style.blur)}px)` : undefined,
    layers,
  };
}

/**
 * Resolves border CSS color (applying borderOpacity), style, width, and outer outline properties.
 * @param {Record<string, any>} [style]
 * @param {string} [defaultColor]
 * @param {number | null | undefined} [widthOverride]
 */
export function resolveBorderCssProperties(style = {}, defaultColor = '#3B1E66', widthOverride = null) {
  const width = Math.max(0, Number(widthOverride ?? style?.borderWidth ?? 0));
  const rawColor = style?.borderColor || defaultColor;
  const borderOpacity = clampNum(style?.borderOpacity, 0, 1, 1);
  const color = borderOpacity < 0.999 ? hexToRgba(rawColor, borderOpacity) : rawColor;
  const borderStyle = style?.borderStyle || 'solid';
  const outlineWidth = Math.max(0, Number(style?.outlineWidth ?? 0));
  const outlineColor = style?.outlineColor || '#6E479E';
  const outlineOffset = Number(style?.outlineOffset ?? 2);
  return {
    width,
    rawColor,
    borderOpacity,
    color,
    borderStyle,
    outlineWidth,
    outlineColor,
    outlineOffset,
    outlineCss: outlineWidth > 0 ? `${outlineWidth}px solid ${outlineColor}` : undefined,
  };
}

export function parseCornerRadius(borderRadius) {
  if (!borderRadius || typeof borderRadius !== 'string') {
    return { uniform: 0, tl: 0, tr: 0, br: 0, bl: 0, isMixed: false, cssValue: '0px' };
  }
  const nums = borderRadius
    .trim()
    .split(/\s+/)
    .map((part) => parseFloat(part))
    .filter((n) => !Number.isNaN(n));

  if (nums.length === 0) {
    return { uniform: 0, tl: 0, tr: 0, br: 0, bl: 0, isMixed: false, cssValue: '0px' };
  }
  if (nums.length === 1) {
    const v = Math.max(0, Math.round(nums[0]));
    return { uniform: v, tl: v, tr: v, br: v, bl: v, isMixed: false, cssValue: `${v}px` };
  }
  if (nums.length === 2) {
    const a = Math.max(0, Math.round(nums[0]));
    const b = Math.max(0, Math.round(nums[1]));
    return {
      uniform: a,
      tl: a,
      tr: b,
      br: a,
      bl: b,
      isMixed: a !== b,
      cssValue: a === b ? `${a}px` : `${a}px ${b}px ${a}px ${b}px`,
    };
  }
  if (nums.length === 3) {
    const tl = Math.max(0, Math.round(nums[0]));
    const tr = Math.max(0, Math.round(nums[1]));
    const br = Math.max(0, Math.round(nums[2]));
    const bl = tr;
    const isMixed = !(tl === tr && tr === br && br === bl);
    return {
      uniform: tl,
      tl,
      tr,
      br,
      bl,
      isMixed,
      cssValue: isMixed ? `${tl}px ${tr}px ${br}px ${bl}px` : `${tl}px`,
    };
  }
  const [tl, tr, br, bl] = nums.slice(0, 4).map((n) => Math.max(0, Math.round(n)));
  const isMixed = !(tl === tr && tr === br && br === bl);
  return {
    uniform: tl,
    tl,
    tr,
    br,
    bl,
    isMixed,
    cssValue: isMixed ? `${tl}px ${tr}px ${br}px ${bl}px` : `${tl}px`,
  };
}

export function formatCornerRadius(tl, tr, br, bl) {
  const c = [tl, tr, br, bl].map((v) => Math.max(0, Math.round(Number(v) || 0)));
  if (c[0] === c[1] && c[1] === c[2] && c[2] === c[3]) {
    return `${c[0]}px`;
  }
  return `${c[0]}px ${c[1]}px ${c[2]}px ${c[3]}px`;
}

export function resolveShapeBorderRadius(kind, style = {}) {
  const hasExplicit =
    style.borderRadius !== undefined &&
    style.borderRadius !== null &&
    String(style.borderRadius).trim() !== '';
  if (hasExplicit) {
    return String(style.borderRadius).trim();
  }
  if (kind === 'circle' || kind === 'circle-ring' || kind === 'pill') {
    return '9999px';
  }
  if (kind === 'rounded-rect') {
    return '14px';
  }
  return '0px';
}

export function buildRoundedPolygonPath(points, radiusPx = 0, boxW = 100, boxH = 100) {
  if (!Array.isArray(points) || points.length < 3) return '';
  const rNumeric = Math.max(0, Number(radiusPx) || 0);
  if (rNumeric <= 0) {
    return (
      `M ${points[0][0]},${points[0][1]} ` +
      points
        .slice(1)
        .map((p) => `L ${p[0]},${p[1]}`)
        .join(' ') +
      ' Z'
    );
  }

  const refSize = Math.max(24, Math.min(Number(boxW) || 120, Number(boxH) || 120));
  const rVb = Math.min(28, (rNumeric / refSize) * 100);
  const n = points.length;
  const segments = [];

  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 0.001 || len2 < 0.001) {
      segments.push({ start: curr, ctrl: curr, end: curr, sharp: true });
      continue;
    }

    const d = Math.min(rVb, len1 * 0.44, len2 * 0.44);
    const sx = curr[0] + (v1x / len1) * d;
    const sy = curr[1] + (v1y / len1) * d;
    const ex = curr[0] + (v2x / len2) * d;
    const ey = curr[1] + (v2y / len2) * d;

    segments.push({
      start: [Number(sx.toFixed(2)), Number(sy.toFixed(2))],
      ctrl: curr,
      end: [Number(ex.toFixed(2)), Number(ey.toFixed(2))],
      sharp: false,
    });
  }

  const parts = [`M ${segments[0].start[0]},${segments[0].start[1]}`];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (i > 0) {
      parts.push(`L ${seg.start[0]},${seg.start[1]}`);
    }
    if (!seg.sharp) {
      parts.push(`Q ${seg.ctrl[0]},${seg.ctrl[1]} ${seg.end[0]},${seg.end[1]}`);
    }
  }
  parts.push('Z');
  return parts.join(' ');
}

let gradStopSeq = 1;
export function makeGradientStopId(prefix = 'stop') {
  gradStopSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${gradStopSeq}`;
}

export function sortGradientStops(stops = []) {
  return [...(stops || [])]
    .map((s, idx) => {
      const parsed = parseColorInput(s?.color || '#6E479E');
      return {
        id: s?.id || `stop-${idx}-${Math.round(Number(s?.position ?? idx * 100))}`,
        color: parsed.valid ? parsed.hex : '#6E479E',
        position: Math.round(clampNum(s?.position, 0, 100, idx === 0 ? 0 : 100) * 10) / 10,
        opacity:
          s?.opacity !== undefined
            ? Math.round(clampNum(s.opacity, 0, 1, 1) * 100) / 100
            : parsed.opacity !== undefined
            ? parsed.opacity
            : 1,
      };
    })
    .sort((a, b) => a.position - b.position);
}

export function interpolateGradientColorAt(stops = [], position = 50) {
  const sorted = sortGradientStops(stops);
  if (sorted.length === 0) return { color: '#6E479E', opacity: 1 };
  const p = clampNum(position, 0, 100, 50);
  if (p <= sorted[0].position) return { color: sorted[0].color, opacity: sorted[0].opacity };
  const last = sorted[sorted.length - 1];
  if (p >= last.position) return { color: last.color, opacity: last.opacity };

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (p >= a.position && p <= b.position) {
      const span = b.position - a.position;
      const t = span > 0.001 ? (p - a.position) / span : 0;
      const rgbA = hexToRgb(a.color);
      const rgbB = hexToRgb(b.color);
      const hex = rgbToHex(
        rgbA.r + (rgbB.r - rgbA.r) * t,
        rgbA.g + (rgbB.g - rgbA.g) * t,
        rgbA.b + (rgbB.b - rgbA.b) * t
      );
      const opacity = Math.round((a.opacity + (b.opacity - a.opacity) * t) * 100) / 100;
      return { color: hex, opacity };
    }
  }
  return { color: sorted[0].color, opacity: sorted[0].opacity };
}

export function parseCssLinearGradientString(cssStr) {
  if (!cssStr || typeof cssStr !== 'string') return null;
  const m = cssStr.trim().match(/^linear-gradient\(([\s\S]+)\)$/i);
  if (!m) return null;
  const parts = [];
  let depth = 0;
  let curr = '';
  for (const ch of m[1]) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(curr.trim());
      curr = '';
    } else {
      curr += ch;
    }
  }
  if (curr.trim()) parts.push(curr.trim());
  if (parts.length < 2) return null;

  let angle = 90;
  let stopStartIdx = 0;
  const angleMatch = parts[0].match(/^(-?[\d.]+)deg$/i);
  if (angleMatch) {
    angle = Number(angleMatch[1]);
    stopStartIdx = 1;
  }

  const rawStops = parts.slice(stopStartIdx);
  if (rawStops.length < 2) return null;
  const stops = rawStops.map((token, idx) => {
    const posMatch = token.match(/(-?[\d.]+)%\s*$/);
    const pos = posMatch
      ? clampNum(parseFloat(posMatch[1]), 0, 100, (idx / (rawStops.length - 1)) * 100)
      : (idx / (rawStops.length - 1)) * 100;
    const colorPart = posMatch ? token.slice(0, posMatch.index).trim() : token.trim();
    const parsed = parseColorInput(colorPart);
    return {
      id: `stop-parsed-${idx}`,
      color: parsed.valid ? parsed.hex : '#6E479E',
      position: Math.round(pos * 10) / 10,
      opacity: parsed.opacity ?? 1,
    };
  });

  return {
    type: 'linear',
    angle,
    centerX: 50,
    centerY: 50,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    startX: 0,
    startY: 50,
    endX: 100,
    endY: 50,
    stops: sortGradientStops(stops),
  };
}

export function normalizeGradientConfig(
  config,
  fallbackStart = '#6E479E',
  fallbackEnd = '#D96497',
  fallbackAngle = 90
) {
  if (config && Array.isArray(config.stops) && config.stops.length >= 2) {
    const type = ['linear', 'radial', 'conic', 'directional'].includes(config.type)
      ? config.type
      : 'linear';
    return {
      type,
      angle: Math.round(clampNum(config.angle, 0, 360, fallbackAngle)),
      centerX: Math.round(clampNum(config.centerX, 0, 100, 50) * 10) / 10,
      centerY: Math.round(clampNum(config.centerY, 0, 100, 50) * 10) / 10,
      radialShape: config.radialShape === 'circle' ? 'circle' : 'ellipse',
      radialSize: ['farthest-corner', 'closest-corner', 'farthest-side', 'closest-side'].includes(
        config.radialSize
      )
        ? config.radialSize
        : 'farthest-corner',
      startX: Math.round(clampNum(config.startX, 0, 100, 0) * 10) / 10,
      startY: Math.round(clampNum(config.startY, 0, 100, 0) * 10) / 10,
      endX: Math.round(clampNum(config.endX, 0, 100, 100) * 10) / 10,
      endY: Math.round(clampNum(config.endY, 0, 100, 100) * 10) / 10,
      stops: sortGradientStops(config.stops),
    };
  }

  const p1 = parseColorInput(fallbackStart);
  const p2 = parseColorInput(fallbackEnd);
  return {
    type: 'linear',
    angle: Math.round(clampNum(fallbackAngle, 0, 360, 90)),
    centerX: 50,
    centerY: 50,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    startX: 0,
    startY: 50,
    endX: 100,
    endY: 50,
    stops: [
      { id: 'stop-start', color: p1.valid ? p1.hex : '#6E479E', position: 0, opacity: p1.opacity ?? 1 },
      { id: 'stop-end', color: p2.valid ? p2.hex : '#D96497', position: 100, opacity: p2.opacity ?? 1 },
    ],
  };
}

export function resolveElementGradientConfig(style = {}, target = 'fill') {
  if (target === 'backdrop') {
    return normalizeGradientConfig(
      style.backdropGradientConfig,
      style.backdropGradientStart || '#F3EFFA',
      style.backdropGradientEnd || '#E0E7FF',
      style.backdropGradientAngle ?? 135
    );
  }
  if (target === 'text') {
    return normalizeGradientConfig(style.textGradient, '#5B3B8C', '#D96497', 90);
  }
  if (target === 'border') {
    return normalizeGradientConfig(style.borderGradient, '#5B3B8C', '#EC4899', 135);
  }
  if (style.gradientConfig?.stops?.length >= 2) {
    return normalizeGradientConfig(style.gradientConfig);
  }
  if (style.backgroundGradient && !style.gradientStart) {
    const parsedCss = parseCssLinearGradientString(style.backgroundGradient);
    if (parsedCss) return parsedCss;
  }
  return normalizeGradientConfig(
    null,
    style.gradientStart || '#6E479E',
    style.gradientEnd || '#D96497',
    style.gradientAngle ?? 90
  );
}

export function buildCssGradient(rawConfig, options = {}) {
  const cfg = normalizeGradientConfig(rawConfig);
  const { forceLinear = false } = options;
  const stops = sortGradientStops(cfg.stops);
  const stopStr = stops
    .map((s) => `${hexToRgba(s.color, s.opacity)} ${Math.round(s.position * 10) / 10}%`)
    .join(', ');

  if (forceLinear || cfg.type === 'linear') {
    return `linear-gradient(${cfg.angle}deg, ${stopStr})`;
  }

  if (cfg.type === 'radial') {
    return `radial-gradient(${cfg.radialShape} ${cfg.radialSize} at ${cfg.centerX}% ${cfg.centerY}%, ${stopStr})`;
  }

  if (cfg.type === 'conic') {
    return `conic-gradient(from ${cfg.angle}deg at ${cfg.centerX}% ${cfg.centerY}%, ${stopStr})`;
  }

  // Custom directional vector: (startX%, startY%) -> (endX%, endY%)
  const dx = cfg.endX - cfg.startX;
  const dy = cfg.endY - cfg.startY;
  if (Math.hypot(dx, dy) < 0.5) {
    return `linear-gradient(${cfg.angle}deg, ${stopStr})`;
  }
  const rad = Math.atan2(dx, -dy);
  const deg = Math.round((((rad * 180) / Math.PI + 360) % 360) * 10) / 10;
  const ux = Math.sin(rad);
  const uy = -Math.cos(rad);
  const halfLen = (Math.abs(ux) * 100 + Math.abs(uy) * 100) / 2 || 50;
  const projStart = 50 + (((cfg.startX - 50) * ux + (cfg.startY - 50) * uy) / (2 * halfLen)) * 100;
  const projEnd = 50 + (((cfg.endX - 50) * ux + (cfg.endY - 50) * uy) / (2 * halfLen)) * 100;

  const mappedStops = stops
    .map((s) => {
      const pct = projStart + (s.position / 100) * (projEnd - projStart);
      return `${hexToRgba(s.color, s.opacity)} ${Math.round(pct * 10) / 10}%`;
    })
    .join(', ');

  return `linear-gradient(${deg}deg, ${mappedStops})`;
}

export function resolveSvgGradientData(rawConfig) {
  const cfg = normalizeGradientConfig(rawConfig);
  const stops = sortGradientStops(cfg.stops);

  if (cfg.type === 'conic') {
    return { kind: 'conic', css: buildCssGradient(cfg), stops, config: cfg };
  }

  if (cfg.type === 'radial') {
    const cx = cfg.centerX;
    const cy = cfg.centerY;
    const dxMin = Math.min(cx, 100 - cx);
    const dxMax = Math.max(cx, 100 - cx);
    const dyMin = Math.min(cy, 100 - cy);
    const dyMax = Math.max(cy, 100 - cy);
    let rPct = 50;
    if (cfg.radialSize === 'closest-side') rPct = Math.max(1, Math.min(dxMin, dyMin));
    else if (cfg.radialSize === 'farthest-side') rPct = Math.max(1, Math.max(dxMax, dyMax));
    else if (cfg.radialSize === 'closest-corner') rPct = Math.max(1, Math.hypot(dxMin, dyMin));
    else rPct = Math.max(1, Math.hypot(dxMax, dyMax));

    return {
      kind: 'radial',
      cx: `${cx}%`,
      cy: `${cy}%`,
      r: `${Math.round(rPct * 10) / 10}%`,
      stops,
      config: cfg,
    };
  }

  if (cfg.type === 'directional') {
    return {
      kind: 'linear',
      x1: `${cfg.startX}%`,
      y1: `${cfg.startY}%`,
      x2: `${cfg.endX}%`,
      y2: `${cfg.endY}%`,
      stops,
      config: cfg,
    };
  }

  const radAngle = (cfg.angle * Math.PI) / 180;
  const x1 = Math.round((50 - Math.sin(radAngle) * 50) * 10) / 10;
  const y1 = Math.round((50 + Math.cos(radAngle) * 50) * 10) / 10;
  const x2 = Math.round((50 + Math.sin(radAngle) * 50) * 10) / 10;
  const y2 = Math.round((50 - Math.cos(radAngle) * 50) * 10) / 10;

  return {
    kind: 'linear',
    x1: `${x1}%`,
    y1: `${y1}%`,
    x2: `${x2}%`,
    y2: `${y2}%`,
    stops,
    config: cfg,
  };
}

export function resolvePatternCss(patternFill = {}) {
  const preset = patternFill?.preset || 'stripes';
  const color = patternFill?.color || '#6E479E';
  const bgColor = patternFill?.backgroundColor || '#F8FAFC';
  const scale = clampNum(patternFill?.scale, 0.4, 3, 1);
  const angle = Math.round(clampNum(patternFill?.angle, -180, 180, -38));
  const opacity = clampNum(patternFill?.opacity, 0.05, 1, 1);
  const fg = hexToRgba(color, opacity);
  const cell = Math.round(16 * scale);

  if (preset === 'stripes') {
    const stripeW = Math.max(2, Math.round(5 * scale));
    const period = Math.max(6, Math.round(14 * scale));
    return {
      preset,
      backgroundColor: bgColor,
      backgroundImage: `repeating-linear-gradient(${angle}deg, ${fg} 0px, ${fg} ${stripeW}px, transparent ${stripeW}px, transparent ${period}px)`,
      backgroundSize: 'auto',
      backgroundPosition: '0 0',
    };
  }
  if (preset === 'dots') {
    const r = Math.max(1.2, Math.round(2.4 * scale * 10) / 10);
    return {
      preset,
      backgroundColor: bgColor,
      backgroundImage: `radial-gradient(circle, ${fg} ${r}px, transparent ${r + 0.5}px)`,
      backgroundSize: `${cell}px ${cell}px`,
      backgroundPosition: '0 0',
    };
  }
  if (preset === 'grid') {
    const g = Math.max(8, Math.round(18 * scale));
    return {
      preset,
      backgroundColor: bgColor,
      backgroundImage: `linear-gradient(to right, ${fg} 1px, transparent 1px), linear-gradient(to bottom, ${fg} 1px, transparent 1px)`,
      backgroundSize: `${g}px ${g}px`,
      backgroundPosition: '0 0',
    };
  }
  if (preset === 'checker') {
    const c = Math.max(8, Math.round(14 * scale));
    return {
      preset,
      backgroundColor: bgColor,
      backgroundImage: `linear-gradient(45deg, ${fg} 25%, transparent 25%), linear-gradient(-45deg, ${fg} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${fg} 75%), linear-gradient(-45deg, transparent 75%, ${fg} 75%)`,
      backgroundSize: `${c * 2}px ${c * 2}px`,
      backgroundPosition: `0 0, 0 ${c}px, ${c}px -${c}px, -${c}px 0px`,
    };
  }
  if (preset === 'crosshatch') {
    const w = Math.max(1.5, Math.round(2 * scale * 10) / 10);
    const p = Math.max(8, Math.round(14 * scale));
    return {
      preset,
      backgroundColor: bgColor,
      backgroundImage: `repeating-linear-gradient(${angle}deg, ${fg} 0px, ${fg} ${w}px, transparent ${w}px, transparent ${p}px), repeating-linear-gradient(${angle + 90}deg, ${fg} 0px, ${fg} ${w}px, transparent ${w}px, transparent ${p}px)`,
      backgroundSize: 'auto',
      backgroundPosition: '0 0',
    };
  }
  // waves
  const waveSize = Math.max(12, Math.round(20 * scale));
  const waveFg = hexToRgba(color, opacity);
  const svgStr = `<svg xmlns='http://www.w3.org/2000/svg' width='${waveSize}' height='${waveSize}' viewBox='0 0 20 20'><path d='M0 10 Q5 4 10 10 T20 10' fill='none' stroke='${waveFg}' stroke-width='2' stroke-linecap='round'/></svg>`;
  return {
    preset: 'waves',
    backgroundColor: bgColor,
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svgStr)}")`,
    backgroundSize: `${waveSize}px ${waveSize}px`,
    backgroundPosition: '0 0',
  };
}

export function resolveImageFillCssData(imageFill = {}) {
  const src = String(imageFill?.src || '').trim();
  const fit = imageFill?.fit || 'cover';
  const zoom = clampNum(imageFill?.zoom, 0.2, 4, 1);
  const offsetX = clampNum(imageFill?.offsetX, -100, 100, 0);
  const offsetY = clampNum(imageFill?.offsetY, -100, 100, 0);
  const opacity = clampNum(imageFill?.opacity, 0, 1, 1);
  const blur = Math.max(0, Number(imageFill?.blur ?? 0));
  const brightness = clampNum(imageFill?.brightness, 0.2, 2.2, 1);
  const overlayType = imageFill?.overlayType || 'none';
  const overlayOpacity = clampNum(imageFill?.overlayOpacity, 0, 1, 0.35);
  const overlayColor = imageFill?.overlayColor || '#0F172A';

  let overlayBackground;
  if (overlayType === 'solid') {
    overlayBackground = hexToRgba(overlayColor, overlayOpacity);
  } else if (overlayType === 'gradient' && imageFill?.overlayGradient?.stops?.length >= 2) {
    overlayBackground = buildCssGradient(imageFill.overlayGradient);
  } else if (overlayType === 'gradient') {
    overlayBackground = `linear-gradient(135deg, ${hexToRgba('#6E479E', overlayOpacity)} 0%, ${hexToRgba('#D96497', overlayOpacity)} 100%)`;
  }

  const filterParts = [];
  if (blur > 0) filterParts.push(`blur(${blur}px)`);
  if (Math.abs(brightness - 1) > 0.01) filterParts.push(`brightness(${brightness})`);

  return {
    hasImage: Boolean(src),
    src,
    fit,
    objectFit: fit === 'original' ? 'none' : fit,
    zoom,
    offsetX,
    offsetY,
    opacity,
    blur,
    brightness,
    filterCss: filterParts.length ? filterParts.join(' ') : undefined,
    transformCss: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
    overlayType,
    overlayOpacity,
    overlayBackground,
  };
}

export function resolveFillCss(style = {}, fallbackColor = '#6E479E') {
  const hasImageFill = style.fillType === 'image' && Boolean(style.imageFill?.src);
  const hasPatternFill = style.fillType === 'pattern';
  const fillType =
    style.fillType ||
    (style.gradientConfig?.stops?.length >= 2 || style.backgroundGradient
      ? 'gradient'
      : style.backgroundColor === 'transparent' || (fallbackColor === 'transparent' && !style.backgroundColor)
      ? 'none'
      : 'solid');
  const isNone = fillType === 'none' || (!hasImageFill && !hasPatternFill && style.backgroundColor === 'transparent');
  const isGradient = fillType === 'gradient';
  const isImage = fillType === 'image';
  const isPattern = fillType === 'pattern';
  const gradientConfig = resolveElementGradientConfig(style, 'fill');
  const patternCss = isPattern ? resolvePatternCss(style.patternFill) : null;
  const imageFillData = isImage ? resolveImageFillCssData(style.imageFill) : null;
  const start = gradientConfig.stops[0]?.color || style.gradientStart || '#6E479E';
  const end = gradientConfig.stops[gradientConfig.stops.length - 1]?.color || style.gradientEnd || '#D96497';
  const angle = gradientConfig.angle ?? Number(style.gradientAngle ?? 90);
  const solidColor = isNone ? 'transparent' : style.backgroundColor || fallbackColor;
  const hasMultiOrAdvanced =
    Boolean(style.gradientConfig?.stops?.length >= 2) &&
    (style.gradientConfig.stops.length > 2 ||
      style.gradientConfig.type !== 'linear' ||
      style.gradientConfig.stops.some((st) => (st.opacity ?? 1) < 1 || (st.position !== 0 && st.position !== 100)));

  const backgroundCss = isNone
    ? 'transparent'
    : isPattern
    ? patternCss.backgroundColor
    : isImage
    ? 'transparent'
    : isGradient
    ? style.gradientConfig?.stops?.length >= 2
      ? buildCssGradient(gradientConfig)
      : style.backgroundGradient || buildCssGradient(gradientConfig)
    : solidColor;

  return {
    fillType,
    isNone,
    isGradient,
    isImage,
    isPattern,
    patternCss,
    imageFillData,
    solidColor,
    backgroundCss,
    gradientConfig,
    hasMultiOrAdvanced,
    start,
    end,
    angle,
  };
}

export function resolveBackdropCss(style = {}) {
  const mode =
    style.backdropFillType ||
    (style.backdropGradientConfig?.stops?.length >= 2
      ? 'gradient'
      : style.backdropColor && style.backdropColor !== 'transparent'
      ? 'solid'
      : 'none');
  if (mode === 'none') return undefined;
  if (mode === 'gradient') {
    const cfg = resolveElementGradientConfig(style, 'backdrop');
    return buildCssGradient(cfg);
  }
  if (style.backdropColor === 'transparent') return undefined;
  return style.backdropColor || '#FFFFFF';
}

export function resolvePageBackgroundCss(page = {}) {
  if (page?.backgroundFillType === 'gradient' && page?.backgroundGradientConfig?.stops?.length >= 2) {
    return buildCssGradient(page.backgroundGradientConfig);
  }
  return page?.backgroundColor || '#FFFFFF';
}

export function resolveTextGradientStyle(style = {}) {
  if (style?.textFillType !== 'gradient' || !style?.textGradient?.stops?.length) {
    return null;
  }
  const css = buildCssGradient(style.textGradient);
  return {
    backgroundImage: css,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    color: 'transparent',
  };
}

/**
 * @param {Record<string, any>} [style]
 * @param {string} [resolvedRadius]
 * @param {number | null | undefined} [strokeWidthOverride]
 */
export function resolveBorderGradientOverlayStyle(style = {}, resolvedRadius = '0px', strokeWidthOverride = null) {
  const bw = Number(strokeWidthOverride ?? style?.borderWidth ?? 0);
  if (style?.borderFillType !== 'gradient' || bw <= 0 || !style?.borderGradient?.stops?.length) {
    return null;
  }
  const css = buildCssGradient(style.borderGradient);
  return {
    position: 'absolute',
    inset: 0,
    borderRadius: resolvedRadius || '0px',
    padding: `${bw}px`,
    background: css,
    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
    WebkitMaskComposite: 'xor',
    mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
    maskComposite: 'exclude',
    pointerEvents: 'none',
    boxSizing: 'border-box',
  };
}
