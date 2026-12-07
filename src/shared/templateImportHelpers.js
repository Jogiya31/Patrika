import { sanitizeRichHtml } from '../components/renderer/DocumentPageRenderer';
import { parseExportedDocHtmlPages } from './docHtmlParser';

export const TEMPLATE_CATEGORIES = [
  { slug: 'newsletter', label: 'Newsletter' },
  { slug: 'government', label: 'Government & Official' },
  { slug: 'business', label: 'Business Correspondence' },
  { slug: 'notices', label: 'Notices & Invitations' },
  { slug: 'administrative', label: 'Administrative' },
];

const VALID_CATEGORY_SLUGS = new Set(TEMPLATE_CATEGORIES.map((c) => c.slug));
const VALID_LANGS = new Set(['hi', 'en', 'bilingual']);

export function detectLanguageFromText(text = '') {
  const str = String(text || '');
  const hasHindi = /[\u0900-\u097F]/.test(str);
  const hasEnglish = /[A-Za-z]{2,}/.test(str);
  if (hasHindi && hasEnglish) return 'bilingual';
  if (hasHindi) return 'hi';
  return 'en';
}

export function deriveNameFromFileName(fileName = '') {
  const base = String(fileName || '')
    .replace(/\.[^/.]+$/, '')
    .replace(/\.patrika-template$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!base) return '';
  return base.replace(/\b\w/g, (m) => m.toUpperCase());
}

function escapeHtmlText(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizePage(page, idx) {
  const elements = Array.isArray(page?.elements)
    ? page.elements.map((el, elIdx) => ({
        ...el,
        id: el?.id || `imp-el-${idx + 1}-${elIdx + 1}-${Date.now()}`,
        type: el?.type || 'text',
        x: typeof el?.x === 'number' ? el.x : 48,
        y: typeof el?.y === 'number' ? el.y : 48,
        w: typeof el?.w === 'number' ? el.w : 320,
        h: typeof el?.h === 'number' ? el.h : 64,
        zIndex: typeof el?.zIndex === 'number' ? el.zIndex : elIdx + 1,
        style: el?.style && typeof el.style === 'object' ? el.style : {},
      }))
    : [];

  return {
    id: page?.id || `imp-page-${idx + 1}`,
    pageNumber: typeof page?.pageNumber === 'number' ? page.pageNumber : idx + 1,
    language: VALID_LANGS.has(page?.language) ? page.language : 'bilingual',
    label: page?.label || `Page ${idx + 1}`,
    backgroundColor: page?.backgroundColor || '#FFFFFF',
    elements,
  };
}

export function normalizeImportedTemplateItem(rawItem, overrides = {}) {
  if (!rawItem || typeof rawItem !== 'object') {
    throw new Error('Template entry must be a JSON object.');
  }

  const templateName = String(
    overrides.templateName ||
      rawItem.templateName ||
      rawItem.name ||
      rawItem.title ||
      ''
  ).trim();

  if (!templateName) {
    throw new Error('Missing template name ("templateName", "name", or "title").');
  }

  const rawPages =
    rawItem.defaultContent?.pages ||
    rawItem.editableContent?.pages ||
    rawItem.pages;

  if (!Array.isArray(rawPages) || rawPages.length === 0) {
    throw new Error(`Template "${templateName}" must include a non-empty "defaultContent.pages" or "pages" array.`);
  }

  const catCandidate = overrides.categorySlug || rawItem.categorySlug || 'administrative';
  const categorySlug = VALID_CATEGORY_SLUGS.has(catCandidate) ? catCandidate : 'administrative';

  let supportedLanguages = ['bilingual', 'hi', 'en'];
  if (Array.isArray(rawItem.supportedLanguages) && rawItem.supportedLanguages.length > 0) {
    const filtered = rawItem.supportedLanguages.filter((l) => VALID_LANGS.has(l));
    if (filtered.length > 0) supportedLanguages = filtered;
  } else if (VALID_LANGS.has(rawItem.languageMode)) {
    supportedLanguages = [rawItem.languageMode];
  }

  const pc = rawItem.pageConfiguration || {};
  const margins = pc.margins || {};

  return {
    templateName,
    categorySlug,
    documentType: String(rawItem.documentType || 'Imported Template').trim() || 'Imported Template',
    description:
      String(
        overrides.description !== undefined && overrides.description !== ''
          ? overrides.description
          : rawItem.description || 'Imported reusable template.'
      ).trim(),
    supportedLanguages,
    layoutStructure:
      rawItem.layoutStructure && typeof rawItem.layoutStructure === 'object'
        ? rawItem.layoutStructure
        : {
            gridSnapPx: 8,
            themePrimary: '#5B3B8C',
            themeAccent: '#0F172A',
            headerEnabled: true,
            footerEnabled: true,
          },
    pageConfiguration: {
      size: ['A4', 'Letter', 'Legal'].includes(pc.size) ? pc.size : 'A4',
      orientation: ['portrait', 'landscape'].includes(pc.orientation) ? pc.orientation : 'portrait',
      margins: {
        top: typeof margins.top === 'number' ? margins.top : 15,
        right: typeof margins.right === 'number' ? margins.right : 15,
        bottom: typeof margins.bottom === 'number' ? margins.bottom : 15,
        left: typeof margins.left === 'number' ? margins.left : 15,
      },
      showPageNumbers: Boolean(pc.showPageNumbers),
    },
    defaultContent: {
      pages: rawPages.map((p, idx) => normalizePage(p, idx)),
    },
    isDefault: Boolean(overrides.isDefault ?? rawItem.isDefault),
  };
}

export function parseJsonTemplatePayload(rawText, singleOverrides = {}) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    throw new Error('Paste template JSON or choose a .json file first.');
  }

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid JSON syntax. Please check the file or pasted JSON.');
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.templates)
    ? parsed.templates
    : Array.isArray(parsed?.items)
    ? parsed.items
    : [parsed];

  if (rawList.length === 0) {
    throw new Error('The JSON payload does not contain any templates.');
  }

  const isBatch = rawList.length > 1;
  const items = rawList.map((entry, idx) => {
    try {
      return normalizeImportedTemplateItem(entry, isBatch ? {} : singleOverrides);
    } catch (err) {
      throw new Error(isBatch ? `Item #${idx + 1}: ${err.message}` : err.message);
    }
  });

  return { items, isBatch };
}

export function convertHtmlOrTextToTemplate({
  content,
  fileName = '',
  templateName = '',
  categorySlug = 'administrative',
  description = '',
  isDefault = false,
}) {
  const raw = String(content || '').trim();
  if (!raw) {
    throw new Error('Provide HTML or plain text content to convert into a template.');
  }

  const looksLikeHtml = /<[a-z][\s\S]*>/i.test(raw);
  let heading = templateName.trim();
  let bodyHtml = '';
  let plainForLang = raw;

  if (looksLikeHtml) {
    const withoutHead = raw
      .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
      .replace(/^[\s\S]*?<body[^>]*>/i, '')
      .replace(/<\/body>[\s\S]*$/i, '');

    const parsedDocPages = parseExportedDocHtmlPages(withoutHead);
    if (parsedDocPages && parsedDocPages.length > 0) {
      const resolvedDocName = (
        templateName.trim() ||
        deriveNameFromFileName(fileName) ||
        'Imported Template'
      ).slice(0, 180);
      const allText = parsedDocPages
        .flatMap((p) => p.elements.map((e) => e.text || ''))
        .join(' ');
      const docLang = detectLanguageFromText(`${resolvedDocName} ${allText}`);
      return [
        normalizeImportedTemplateItem(
          {
            templateName: resolvedDocName,
            categorySlug,
            documentType: 'Imported HTML Template',
            description:
              description.trim() ||
              `Imported from ${fileName || 'HTML layout'}.`,
            supportedLanguages:
              docLang === 'bilingual' ? ['bilingual', 'hi', 'en'] : [docLang, 'bilingual'],
            defaultContent: { pages: parsedDocPages },
            pageConfiguration: { showPageNumbers: false },
            isDefault,
          },
          {}
        ),
      ];
    }

    if (!heading) {
      const hMatch = withoutHead.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i) || raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (hMatch) {
        heading = hMatch[1].replace(/<[^>]+>/g, '').trim();
      }
    }

    bodyHtml = sanitizeRichHtml(withoutHead).trim();
    plainForLang = bodyHtml.replace(/<[^>]+>/g, ' ');
  } else {
    const paragraphs = raw
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block) => `<p style="margin:0 0 10px 0;">${escapeHtmlText(block).replace(/\n/g, '<br/>')}</p>`);

    bodyHtml = paragraphs.join('') || `<p>${escapeHtmlText(raw)}</p>`;
  }

  const resolvedName = (heading || deriveNameFromFileName(fileName) || 'Imported Template').slice(0, 180);
  const detectedLang = detectLanguageFromText(`${resolvedName} ${plainForLang}`);
  const fontFamily =
    detectedLang === 'hi'
      ? "'Noto Sans Devanagari', sans-serif"
      : "'DM Sans', 'Noto Sans Devanagari', sans-serif";

  const elements = [
    {
      id: 'imp-txt-body',
      type: 'text',
      semanticRole: 'body',
      x: 40,
      y: 40,
      w: 714,
      h: 1043,
      zIndex: 1,
      text: plainForLang.trim(),
      html: bodyHtml,
      style: {
        fontFamily,
        fontSize: 13.5,
        fontWeight: '400',
        color: '#1E293B',
        lineHeight: 1.6,
        textAlign: 'left',
        fillType: 'none',
        borderWidth: 0,
        padding: 4,
      },
    },
  ];

  return [
    normalizeImportedTemplateItem(
      {
        templateName: templateName.trim() || resolvedName,
        categorySlug,
        documentType: looksLikeHtml ? 'Imported HTML Template' : 'Imported Text Template',
        description:
          description.trim() ||
          `Imported from ${fileName || (looksLikeHtml ? 'HTML markup' : 'text content')}.`,
        supportedLanguages:
          detectedLang === 'bilingual' ? ['bilingual', 'hi', 'en'] : [detectedLang, 'bilingual'],
        defaultContent: {
          pages: [
            {
              id: 'imp-page-1',
              pageNumber: 1,
              language: detectedLang,
              label:
                detectedLang === 'hi'
                  ? 'Page 1 · Hindi (हिन्दी)'
                  : detectedLang === 'bilingual'
                  ? 'Page 1 · Bilingual'
                  : 'Page 1 · English',
              backgroundColor: '#FFFFFF',
              elements,
            },
          ],
        },
        isDefault,
      },
      {}
    ),
  ];
}

export function convertImageToTemplate({
  src,
  fileName = '',
  templateName = '',
  categorySlug = 'government',
  description = '',
  placement = 'letterhead',
  isDefault = false,
}) {
  if (!src) {
    throw new Error('Select an image file (PNG, JPG, WebP, or SVG) first.');
  }

  const resolvedName =
    templateName.trim() || deriveNameFromFileName(fileName) || 'Scanned Letterhead Template';

  const elements =
    placement === 'background'
      ? [
          {
            id: 'imp-bg-image',
            type: 'image',
            semanticRole: 'decorative',
            x: 0,
            y: 0,
            w: 794,
            h: 1123,
            zIndex: 1,
            src,
            alt: resolvedName,
            style: { opacity: 1, borderWidth: 0 },
          },
          {
            id: 'imp-bg-body',
            type: 'text',
            semanticRole: 'body',
            x: 56,
            y: 120,
            w: 682,
            h: 880,
            zIndex: 2,
            text: 'Double-click to edit text...',
            html: '<p style="margin:0;">Double-click to edit text...</p>',
            style: {
              fontFamily: "'DM Sans', 'Noto Sans Devanagari', sans-serif",
              fontSize: 13.5,
              color: '#1E293B',
              lineHeight: 1.6,
              fillType: 'none',
              borderWidth: 0,
              padding: 8,
            },
          },
        ]
      : [
          {
            id: 'imp-lh-banner',
            type: 'image',
            semanticRole: 'logo',
            x: 40,
            y: 32,
            w: 714,
            h: 150,
            zIndex: 1,
            src,
            alt: resolvedName,
            style: { opacity: 1, borderWidth: 0 },
          },
          {
            id: 'imp-lh-body',
            type: 'text',
            semanticRole: 'body',
            x: 40,
            y: 198,
            w: 714,
            h: 880,
            zIndex: 2,
            text: 'Double-click to edit text...',
            html: '<p style="margin:0;">Double-click to edit text...</p>',
            style: {
              fontFamily: "'DM Sans', 'Noto Sans Devanagari', sans-serif",
              fontSize: 13.5,
              color: '#1E293B',
              lineHeight: 1.65,
              fillType: 'none',
              borderWidth: 0,
              padding: 4,
            },
          },
        ];

  return [
    normalizeImportedTemplateItem(
      {
        templateName: resolvedName,
        categorySlug,
        documentType: placement === 'background' ? 'Image Overlay Template' : 'Letterhead Template',
        description:
          description.trim() ||
          `Imported letterhead/graphic template from ${fileName || 'uploaded image'}.`,
        supportedLanguages: ['bilingual', 'hi', 'en'],
        defaultContent: {
          pages: [
            {
              id: 'imp-img-page-1',
              pageNumber: 1,
              language: 'bilingual',
              label: 'Page 1 · Bilingual',
              backgroundColor: '#FFFFFF',
              elements,
            },
          ],
        },
        isDefault,
      },
      {}
    ),
  ];
}

export function exportTemplateAsJson(template) {
  if (!template) return;
  const cleanPayload = {
    templateName: template.templateName,
    categorySlug: template.categorySlug || 'administrative',
    documentType: template.documentType || 'Custom Template',
    description: template.description || '',
    supportedLanguages: template.supportedLanguages || ['bilingual', 'hi', 'en'],
    pageConfiguration: template.pageConfiguration || {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      showPageNumbers: true,
    },
    layoutStructure: template.layoutStructure || {
      gridSnapPx: 8,
      themePrimary: '#5B3B8C',
      themeAccent: '#0F172A',
    },
    defaultContent: template.defaultContent || { pages: [] },
  };

  const json = JSON.stringify(cleanPayload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeSlug = String(template.templateName || 'template')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'template';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeSlug}.patrika-template.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
