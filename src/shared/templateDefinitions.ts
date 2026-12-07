export type LanguageMode = 'hi' | 'en' | 'bilingual';
export type DocumentStatus = 'draft' | 'review' | 'final' | 'archived';

export interface StatCardItem {
  id: string;
  iconKey: 'pie' | 'building' | 'network' | 'kpi';
  iconColor: string;
  label: string;
  value: string;
}

export interface ElementStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  color?: string;
  backgroundColor?: string;
  backgroundGradient?: string;
  fillType?: 'solid' | 'gradient' | 'none';
  gradientStart?: string;
  gradientEnd?: string;
  gradientAngle?: number;
  backdropFillType?: 'none' | 'solid' | 'gradient';
  backdropColor?: string;
  backdropGradientStart?: string;
  backdropGradientEnd?: string;
  backdropGradientAngle?: number;
  objectFit?: 'contain' | 'cover' | 'fill';
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  lineHeight?: number;
  letterSpacing?: number;
  padding?: number;
  borderRadius?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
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
  blur?: number;
  mixBlendMode?: 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
}

export type ShapeKind =
  | 'rect'
  | 'rectangle'
  | 'rounded-rect'
  | 'pill'
  | 'circle'
  | 'circle-ring'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'seal-burst'
  | 'line'
  | 'arrow'
  | 'double-arrow'
  | 'chevron'
  | 'ribbon-wave'
  | 'arch'
  | 'corner-bracket'
  | 'callout-bubble'
  | 'diagonal-stripes-teal'
  | 'diagonal-stripes-gray'
  | 'dot-grid';

export interface DocumentElement {
  id: string;
  type: 'text' | 'image' | 'shape' | 'stat-cards' | 'table' | 'header' | 'footer' | 'divider' | 'logo-card';
  semanticRole?: string;
  sharedGroupKey?: string;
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
