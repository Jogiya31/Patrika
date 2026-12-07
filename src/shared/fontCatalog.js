export const BUILTIN_FONT_GROUPS = [
  {
    label: 'Hindi & Devanagari Fonts',
    fonts: [
      { label: 'Noto Sans Devanagari (Hindi Clean)', value: "'Noto Sans Devanagari', sans-serif" },
      { label: 'Noto Serif Devanagari (Hindi Serif)', value: "'Noto Serif Devanagari', serif" },
      { label: 'Hind (Devanagari Modern)', value: "'Hind', 'Noto Sans Devanagari', sans-serif" },
      { label: 'Tiro Devanagari Hindi (Book)', value: "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', serif" },
      { label: 'Kalam (Devanagari Handwriting)', value: "'Kalam', 'Noto Sans Devanagari', cursive" },
      { label: 'Rozha One (Devanagari Display)', value: "'Rozha One', 'Noto Serif Devanagari', serif" },
    ],
  },
  {
    label: 'Modern Sans & Geometric',
    fonts: [
      { label: 'Plus Jakarta Sans (Display)', value: "'Plus Jakarta Sans', sans-serif" },
      { label: 'DM Sans (Body)', value: "'DM Sans', sans-serif" },
      { label: 'Inter (UI & Editorial)', value: "'Inter', sans-serif" },
      { label: 'Poppins (Geometric)', value: "'Poppins', sans-serif" },
      { label: 'Montserrat (Headlines)', value: "'Montserrat', sans-serif" },
      { label: 'Raleway (Elegant Sans)', value: "'Raleway', sans-serif" },
      { label: 'Lato (Clean Corporate)', value: "'Lato', sans-serif" },
      { label: 'Open Sans (Readable)', value: "'Open Sans', sans-serif" },
      { label: 'Roboto (Neutral Sans)', value: "'Roboto', sans-serif" },
      { label: 'Oswald (Condensed Headline)', value: "'Oswald', sans-serif" },
    ],
  },
  {
    label: 'Editorial Serif & Display',
    fonts: [
      { label: 'Playfair Display (Luxury Headline)', value: "'Playfair Display', serif" },
      { label: 'Merriweather (Editorial Serif)', value: "'Merriweather', serif" },
      { label: 'Lora (Classic Contemporary)', value: "'Lora', serif" },
      { label: 'Crimson Pro (Formal Book)', value: "'Crimson Pro', serif" },
      { label: 'Georgia (Classic Serif)', value: "Georgia, 'Times New Roman', serif" },
      { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
    ],
  },
  {
    label: 'Script, Signature & Calligraphy',
    fonts: [
      { label: 'Dancing Script (Flowing Script)', value: "'Dancing Script', cursive" },
      { label: 'Great Vibes (Formal Signature)', value: "'Great Vibes', cursive" },
      { label: 'Pacifico (Brush Script)', value: "'Pacifico', cursive" },
    ],
  },
  {
    label: 'Monospace & System Print',
    fonts: [
      { label: 'JetBrains Mono (Tabular)', value: "'JetBrains Mono', monospace" },
      { label: 'Courier New (Mono)', value: "'Courier New', Courier, monospace" },
      { label: 'Arial / Helvetica', value: 'Arial, Helvetica, sans-serif' },
      { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
      { label: 'Trebuchet MS', value: "'Trebuchet MS', sans-serif" },
    ],
  },
];

export const FONT_STYLE_OPTIONS = [
  { label: 'Thin (100)', weight: '100', style: 'normal' },
  { label: 'ExtraLight (200)', weight: '200', style: 'normal' },
  { label: 'Light (300)', weight: '300', style: 'normal' },
  { label: 'Regular (400)', weight: '400', style: 'normal' },
  { label: 'Medium (500)', weight: '500', style: 'normal' },
  { label: 'SemiBold (600)', weight: '600', style: 'normal' },
  { label: 'Bold (700)', weight: '700', style: 'normal' },
  { label: 'ExtraBold (800)', weight: '800', style: 'normal' },
  { label: 'Black (900)', weight: '900', style: 'normal' },
  { label: 'Light Italic (300)', weight: '300', style: 'italic' },
  { label: 'Italic (400)', weight: '400', style: 'italic' },
  { label: 'Medium Italic (500)', weight: '500', style: 'italic' },
  { label: 'SemiBold Italic (600)', weight: '600', style: 'italic' },
  { label: 'Bold Italic (700)', weight: '700', style: 'italic' },
  { label: 'ExtraBold Italic (800)', weight: '800', style: 'italic' },
];

export const TEXT_STYLE_PRESETS = [
  { id: 'display', label: 'Display', fontSize: 32, fontWeight: '800', fontStyle: 'normal', lineHeight: 1.2, letterSpacing: -0.5 },
  { id: 'h1', label: 'H1', fontSize: 24, fontWeight: '700', fontStyle: 'normal', lineHeight: 1.25, letterSpacing: -0.2 },
  { id: 'h2', label: 'H2', fontSize: 18, fontWeight: '600', fontStyle: 'normal', lineHeight: 1.35, letterSpacing: 0 },
  { id: 'subtitle', label: 'Subtitle', fontSize: 15, fontWeight: '500', fontStyle: 'normal', lineHeight: 1.4, letterSpacing: 0.2 },
  { id: 'body', label: 'Body', fontSize: 13, fontWeight: '400', fontStyle: 'normal', lineHeight: 1.55, letterSpacing: 0 },
  { id: 'quote', label: 'Quote', fontSize: 15, fontWeight: '400', fontStyle: 'italic', lineHeight: 1.6, letterSpacing: 0 },
  { id: 'caption', label: 'Caption', fontSize: 11, fontWeight: '500', fontStyle: 'normal', lineHeight: 1.4, letterSpacing: 0.3 },
];

export function deriveFontFamilyName(originalName = '') {
  const withoutExt = String(originalName).replace(/\.(ttf|otf|woff2?|eot)$/i, '');
  const cleaned = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/['"`\\<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 64) || 'Custom Font';
}

export function formatCssFontFamily(familyName) {
  const safe = String(familyName || 'Custom Font').replace(/['"`\\]/g, '').trim() || 'Custom Font';
  return `'${safe}', sans-serif`;
}

export function detectFontFormat(fileExtension = '', mimeType = '') {
  const ext = String(fileExtension).toLowerCase().replace(/^\./, '');
  const mime = String(mimeType).toLowerCase();
  if (ext === 'woff2' || mime.includes('woff2')) return 'woff2';
  if (ext === 'woff' || mime.includes('woff')) return 'woff';
  if (ext === 'otf' || mime.includes('otf') || mime.includes('opentype')) return 'opentype';
  return 'truetype';
}

export function isFontAsset(asset) {
  if (!asset) return false;
  if (asset.assetCategory === 'font') return true;
  const mime = String(asset.mimeType || '').toLowerCase();
  if (mime.startsWith('font/')) return true;
  return /\.(ttf|otf|woff2?)$/i.test(String(asset.originalName || ''));
}

export function getCustomFontOptions(assets = []) {
  const seen = new Set();
  const list = [];
  for (const asset of assets) {
    if (!isFontAsset(asset)) continue;
    const family = asset.fontFamilyName || deriveFontFamilyName(asset.originalName);
    const value = formatCssFontFamily(family);
    if (seen.has(value)) continue;
    seen.add(value);
    list.push({
      id: asset.id,
      label: family,
      value,
      originalName: asset.originalName,
      format: detectFontFormat(asset.fileExtension, asset.mimeType),
    });
  }
  return list;
}

export function buildFontFaceCss(assets = [], resolveUrlFn = (u) => u) {
  const rules = [];
  for (const asset of assets) {
    if (!isFontAsset(asset)) continue;
    const family = (asset.fontFamilyName || deriveFontFamilyName(asset.originalName)).replace(
      /['"`\\]/g,
      ''
    );
    const src = asset.dataUrl || resolveUrlFn(asset.url || '');
    if (!src) continue;
    const format = detectFontFormat(asset.fileExtension, asset.mimeType);
    rules.push(
      `@font-face {\n  font-family: '${family}';\n  src: url('${src}') format('${format}');\n  font-weight: 100 900;\n  font-style: normal;\n  font-display: swap;\n}`
    );
  }
  return rules.join('\n');
}

export function syncCustomFontFaces(assets = [], resolveUrlFn = (u) => u) {
  if (typeof document === 'undefined') return;
  const styleId = 'patrika-custom-fonts';
  let styleEl = document.getElementById(styleId);
  const cssText = buildFontFaceCss(assets, resolveUrlFn);
  if (!cssText) {
    if (styleEl) styleEl.textContent = '';
    return;
  }
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== cssText) {
    styleEl.textContent = cssText;
  }
}
