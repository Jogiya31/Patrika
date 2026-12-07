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
  { id: 'royal-purple', label: 'Royal Purple', start: '#6E479E', end: '#D96497', angle: 135 },
  { id: 'indigo-sky', label: 'Indigo Sky', start: '#312E81', end: '#2563EB', angle: 135 },
  { id: 'teal-ocean', label: 'Teal Ocean', start: '#0F766E', end: '#14B8A6', angle: 90 },
  { id: 'amber-gold', label: 'Amber Gold', start: '#B45309', end: '#F59E0B', angle: 135 },
  { id: 'slate-ink', label: 'Slate Ink', start: '#0F172A', end: '#475569', angle: 135 },
];

export const BLEND_MODES = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
];

export function hexToRgba(hex, opacity = 1) {
  const safeOp = Math.max(0, Math.min(1, Number.isFinite(Number(opacity)) ? Number(opacity) : 1));
  if (!hex || typeof hex !== 'string') {
    return `rgba(15, 23, 42, ${safeOp})`;
  }
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${safeOp})`;
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${safeOp})`;
    }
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

export function resolveEffectsCss(style = {}) {
  const sh = resolveShadowParams(style);
  const rgba = hexToRgba(sh.color, sh.opacity);
  const boxShadow = sh.enabled
    ? `${sh.inset ? 'inset ' : ''}${sh.x}px ${sh.y}px ${sh.blur}px ${sh.spread}px ${rgba}`
    : undefined;

  const filterParts = [];
  if (sh.enabled && !sh.inset) {
    // SVG drop-shadow works cleanly around non-rectangular vector geometry
    filterParts.push(`drop-shadow(${sh.x}px ${sh.y}px ${Math.max(0, Math.round(sh.blur / 2))}px ${rgba})`);
  }
  if (Number(style.blur) > 0) {
    filterParts.push(`blur(${Number(style.blur)}px)`);
  }

  return {
    boxShadow,
    svgFilter: filterParts.length ? filterParts.join(' ') : undefined,
    layerBlurFilter: Number(style.blur) > 0 ? `blur(${Number(style.blur)}px)` : undefined,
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

export function resolveFillCss(style = {}, fallbackColor = '#6E479E') {
  const fillType =
    style.fillType ||
    (style.backgroundGradient
      ? 'gradient'
      : style.backgroundColor === 'transparent' || fallbackColor === 'transparent' && !style.backgroundColor
      ? 'none'
      : 'solid');
  const isNone = fillType === 'none' || style.backgroundColor === 'transparent';
  const isGradient = fillType === 'gradient';
  const start = style.gradientStart || '#6E479E';
  const end = style.gradientEnd || '#D96497';
  const angle = Number(style.gradientAngle ?? 90);
  const solidColor = isNone ? 'transparent' : style.backgroundColor || fallbackColor;
  const backgroundCss = isNone
    ? 'transparent'
    : isGradient
    ? style.backgroundGradient || `linear-gradient(${angle}deg, ${start} 0%, ${end} 100%)`
    : solidColor;

  return { fillType, isNone, isGradient, solidColor, backgroundCss, start, end, angle };
}

export function resolveBackdropCss(style = {}) {
  const mode =
    style.backdropFillType ||
    (style.backdropColor && style.backdropColor !== 'transparent' ? 'solid' : 'none');
  if (mode === 'none') return undefined;
  if (mode === 'gradient') {
    const start = style.backdropGradientStart || '#F3EFFA';
    const end = style.backdropGradientEnd || '#E0E7FF';
    const angle = Number(style.backdropGradientAngle ?? 135);
    return `linear-gradient(${angle}deg, ${start} 0%, ${end} 100%)`;
  }
  if (style.backdropColor === 'transparent') return undefined;
  return style.backdropColor || '#FFFFFF';
}
