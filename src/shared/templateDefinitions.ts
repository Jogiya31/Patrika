export type LanguageMode = 'hi' | 'en' | 'bilingual';
export type DocumentStatus = 'draft' | 'review' | 'final' | 'archived';

export interface StatCardItem {
  id: string;
  iconKey: 'pie' | 'building' | 'network' | 'kpi';
  iconColor: string;
  label: string;
  value: string;
}

export interface GradientStop {
  id: string;
  color: string;
  position: number;
  opacity: number;
}

export interface GradientConfig {
  type: 'linear' | 'radial' | 'conic' | 'directional';
  angle: number;
  centerX: number;
  centerY: number;
  radialShape?: 'ellipse' | 'circle';
  radialSize?: 'farthest-corner' | 'closest-corner' | 'farthest-side' | 'closest-side';
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
  stops: GradientStop[];
}

export interface ImageFillConfig {
  src: string;
  fit?: 'cover' | 'contain' | 'fill' | 'original';
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
  blur?: number;
  brightness?: number;
  overlayType?: 'none' | 'solid' | 'gradient';
  overlayColor?: string;
  overlayOpacity?: number;
  overlayGradient?: GradientConfig;
}

export interface PatternFillConfig {
  preset: 'stripes' | 'dots' | 'grid' | 'checker' | 'crosshatch' | 'waves';
  color: string;
  backgroundColor?: string;
  scale?: number;
  angle?: number;
  opacity?: number;
}

export interface ShadowLayer {
  id: string;
  type?: 'drop' | 'inner' | 'glow';
  enabled?: boolean;
  x: number;
  y: number;
  blur: number;
  spread?: number;
  color: string;
  opacity: number;
  inset?: boolean;
}

export interface RulerGuide {
  id: string;
  axis: 'x' | 'y';
  position: number;
}

export interface GroupNodeMeta {
  id: string;
  name: string;
  parentGroupId?: string | null;
  collapsed?: boolean;
}

export interface ElementStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  color?: string;
  textFillType?: 'solid' | 'gradient';
  textGradient?: GradientConfig;
  backgroundColor?: string;
  backgroundGradient?: string;
  fillType?: 'solid' | 'gradient' | 'image' | 'pattern' | 'none';
  gradientStart?: string;
  gradientEnd?: string;
  gradientAngle?: number;
  gradientConfig?: GradientConfig;
  imageFill?: ImageFillConfig;
  patternFill?: PatternFillConfig;
  backdropFillType?: 'none' | 'solid' | 'gradient';
  backdropColor?: string;
  backdropGradientStart?: string;
  backdropGradientEnd?: string;
  backdropGradientAngle?: number;
  backdropGradientConfig?: GradientConfig;
  objectFit?: 'contain' | 'cover' | 'fill';
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  lineHeight?: number;
  letterSpacing?: number;
  padding?: number;
  borderRadius?: string;
  borderColor?: string;
  borderOpacity?: number;
  borderFillType?: 'solid' | 'gradient';
  borderGradient?: GradientConfig;
  borderWidth?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'double';
  outlineWidth?: number;
  outlineColor?: string;
  outlineOffset?: number;
  opacity?: number;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  shadow?: boolean;
  shadowPreset?: 'none' | 'soft' | 'medium' | 'deep' | 'hard' | 'glow' | 'inner' | 'custom';
  shadowX?: number;
  shadowY?: number;
  shadowBlur?: number;
  shadowSpread?: number;
  shadowColor?: string;
  shadowOpacity?: number;
  shadowInset?: boolean;
  shadows?: ShadowLayer[];
  blur?: number;
  mixBlendMode?:
    | 'normal'
    | 'multiply'
    | 'screen'
    | 'overlay'
    | 'darken'
    | 'lighten'
    | 'color-dodge'
    | 'color-burn'
    | 'hard-light'
    | 'soft-light'
    | 'difference';
}

export type ShapeKind =
  | 'rect'
  | 'rectangle'
  | 'rounded-rect'
  | 'pill'
  | 'circle'
  | 'ellipse'
  | 'circle-ring'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'seal-burst'
  | 'badge-shield'
  | 'line'
  | 'curved-line'
  | 'arrow'
  | 'double-arrow'
  | 'elbow-connector'
  | 'chevron'
  | 'ribbon-wave'
  | 'banner-ribbon'
  | 'arch'
  | 'corner-bracket'
  | 'callout-bubble'
  | 'blob-organic'
  | 'blob-pebble'
  | 'blob-splash'
  | 'diagonal-stripes-teal'
  | 'diagonal-stripes-gray'
  | 'dot-grid'
  | 'custom';

export interface PathNode {
  id: string;
  x: number;
  y: number;
  type: 'corner' | 'smooth' | 'symmetric';
  inX?: number;
  inY?: number;
  outX?: number;
  outY?: number;
}

export interface CustomPathData {
  closed: boolean;
  nodes: PathNode[];
  sourceShapeKind?: string;
  initialNodes?: PathNode[];
  initialClosed?: boolean;
}

export interface DocumentElement {
  id: string;
  name?: string;
  type: 'text' | 'image' | 'shape' | 'stat-cards' | 'table' | 'header' | 'footer' | 'divider' | 'logo-card';
  semanticRole?: string;
  sharedGroupKey?: string;
  parentId?: string;
  groupId?: string;
  groupName?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  locked?: boolean;
  hidden?: boolean;
  aspectRatioLocked?: boolean;
  text?: string;
  html?: string;
  src?: string;
  alt?: string;
  shapeKind?: ShapeKind;
  customPath?: CustomPathData;
  cards?: StatCardItem[];
  rows?: string[][];
  style: ElementStyle;
}

export interface DocumentPage {
  id: string;
  pageNumber: number;
  language: 'hi' | 'en';
  label: string;
  backgroundColor: string;
  backgroundFillType?: 'solid' | 'gradient';
  backgroundGradientConfig?: GradientConfig;
  groups?: Record<string, GroupNodeMeta>;
  guides?: RulerGuide[];
  elements: DocumentElement[];
}

export interface PageConfiguration {
  size: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  margins: { top: number; right: number; bottom: number; left: number };
  showPageNumbers?: boolean;
}

export interface EditableDocumentContent {
  pages: DocumentPage[];
}

export interface TemplateSeedDefinition {
  id: string;
  slug: string;
  templateName: string;
  categorySlug: string;
  categoryName: string;
  documentType: string;
  description: string;
  supportedLanguages: LanguageMode[];
  isBuiltIn: boolean;
  isDefault: boolean;
  pageConfiguration: PageConfiguration;
  layoutStructure: {
    gridSnapPx: number;
    themePrimary: string;
    themeAccent: string;
    headerEnabled: boolean;
    footerEnabled: boolean;
  };
  defaultContent: EditableDocumentContent;
}

export const BUILT_IN_TEMPLATES: TemplateSeedDefinition[] = [];
