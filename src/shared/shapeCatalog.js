export const SHAPE_CATEGORIES = [
  {
    id: 'basic',
    label: 'Basic & Frames',
    items: [
      { kind: 'rect', label: 'Rectangle', shortcut: 'R', defaultW: 180, defaultH: 100, defaultRadius: '0px' },
      { kind: 'rounded-rect', label: 'Rounded Card', defaultW: 220, defaultH: 120, defaultRadius: '14px' },
      { kind: 'pill', label: 'Capsule Strip', defaultW: 200, defaultH: 48, defaultRadius: '9999px' },
      { kind: 'circle', label: 'Circle', shortcut: 'O', defaultW: 120, defaultH: 120, defaultRadius: '9999px' },
      { kind: 'ellipse', label: 'Ellipse', defaultW: 180, defaultH: 110, defaultRadius: '9999px' },
      { kind: 'circle-ring', label: 'Ring Frame', defaultW: 120, defaultH: 120, defaultStrokeWidth: 6 },
    ],
  },
  {
    id: 'polygons',
    label: 'Polygons & Badges',
    items: [
      { kind: 'triangle', label: 'Triangle', defaultW: 120, defaultH: 110 },
      { kind: 'diamond', label: 'Diamond', defaultW: 120, defaultH: 120 },
      { kind: 'pentagon', label: 'Pentagon', defaultW: 120, defaultH: 115 },
      { kind: 'hexagon', label: 'Hexagon', defaultW: 124, defaultH: 110 },
      { kind: 'octagon', label: 'Octagon', defaultW: 120, defaultH: 120 },
      { kind: 'star', label: 'Star', defaultW: 120, defaultH: 120 },
      { kind: 'seal-burst', label: 'Official Seal', defaultW: 130, defaultH: 130 },
      { kind: 'badge-shield', label: 'Shield Badge', defaultW: 116, defaultH: 132 },
    ],
  },
  {
    id: 'lines',
    label: 'Lines & Connectors',
    items: [
      { kind: 'line', label: 'Line Divider', shortcut: 'L', isDivider: true, defaultW: 420, defaultH: 4 },
      { kind: 'curved-line', label: 'Curved Connector', defaultW: 200, defaultH: 72 },
      { kind: 'elbow-connector', label: 'Elbow Connector', defaultW: 180, defaultH: 90 },
      { kind: 'arrow', label: 'Arrow', defaultW: 180, defaultH: 44 },
      { kind: 'double-arrow', label: 'Double Arrow', defaultW: 200, defaultH: 44 },
      { kind: 'chevron', label: 'Chevron Ribbon', defaultW: 180, defaultH: 64 },
    ],
  },
  {
    id: 'newsletter',
    label: 'Decorative & Banners',
    items: [
      { kind: 'ribbon-wave', label: 'Wave Banner', defaultW: 794, defaultH: 96 },
      { kind: 'banner-ribbon', label: 'Ribbon Banner', defaultW: 260, defaultH: 72 },
      { kind: 'arch', label: 'Arch Dome', defaultW: 160, defaultH: 140 },
      { kind: 'corner-bracket', label: 'Corner Frame', defaultW: 140, defaultH: 140 },
      { kind: 'callout-bubble', label: 'Callout Box', defaultW: 210, defaultH: 110 },
      { kind: 'diagonal-stripes-teal', label: 'Teal Stripes', defaultW: 220, defaultH: 80 },
      { kind: 'diagonal-stripes-gray', label: 'Slate Stripes', defaultW: 220, defaultH: 80 },
      { kind: 'dot-grid', label: 'Dot Pattern', defaultW: 160, defaultH: 120 },
    ],
  },
  {
    id: 'abstract',
    label: 'Abstract & Organic',
    items: [
      { kind: 'blob-organic', label: 'Organic Blob', defaultW: 160, defaultH: 150 },
      { kind: 'blob-pebble', label: 'Soft Pebble', defaultW: 170, defaultH: 130 },
      { kind: 'blob-splash', label: 'Fluid Splash', defaultW: 160, defaultH: 160 },
    ],
  },
];

export const ALL_SHAPE_ITEMS = SHAPE_CATEGORIES.flatMap((c) => c.items);

export const COLOR_PRESETS = [
  '#6E479E',
  '#D96497',
  '#1E3A8A',
  '#0F766E',
  '#B45309',
  '#0F172A',
  '#CBD5E1',
  '#FFFFFF',
];

export function createShapeElement(shapeMeta, coords = {}, zIndex = 4) {
  const kind = shapeMeta?.kind || 'rect';
  const w = Math.max(16, Math.round(coords.w ?? shapeMeta?.defaultW ?? 160));
  const h = Math.max(4, Math.round(coords.h ?? shapeMeta?.defaultH ?? 80));
  const x = Math.round(coords.x ?? 80);
  const y = Math.round(coords.y ?? 160);
  const isLine = kind === 'line' || Boolean(shapeMeta?.isDivider);
  const isOpenConnector = kind === 'curved-line' || kind === 'elbow-connector';

  let defaultColor = '#6E479E';
  let fillType = 'solid';
  let borderColor = '#3B1E66';
  let borderWidth = 0;

  if (isLine) {
    defaultColor = '#64748B';
    borderColor = '#64748B';
  } else if (isOpenConnector) {
    fillType = 'none';
    defaultColor = 'transparent';
    borderColor = '#6E479E';
    borderWidth = 3;
  } else if (kind === 'circle-ring' || kind === 'corner-bracket') {
    fillType = 'none';
    defaultColor = 'transparent';
    borderColor = '#6E479E';
    borderWidth = kind === 'circle-ring' ? 6 : 4;
  } else if (kind === 'diagonal-stripes-teal') {
    defaultColor = '#0D9488';
  } else if (kind === 'diagonal-stripes-gray') {
    defaultColor = '#94A3B8';
  } else if (kind === 'dot-grid') {
    defaultColor = '#6E479E';
  }

  return {
    name: shapeMeta?.label || kind,
    type: isLine ? 'divider' : 'shape',
    semanticRole: isLine ? 'divider' : 'decoration',
    shapeKind: kind,
    x,
    y,
    w,
    h,
    zIndex,
    style: {
      fillType,
      backgroundColor: defaultColor,
      gradientStart: '#6E479E',
      gradientEnd: '#D96497',
      gradientAngle: 90,
      borderRadius: shapeMeta?.defaultRadius || '0px',
      borderColor,
      borderOpacity: 1,
      borderWidth,
      borderStyle: 'solid',
      opacity: kind === 'diagonal-stripes-teal' || kind === 'diagonal-stripes-gray' || kind === 'dot-grid' ? 0.7 : 1,
      rotation: 0,
    },
  };
}
